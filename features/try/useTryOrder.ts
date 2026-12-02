"use client";

// The /try order in flight (DECISIONS G3, ARCHITECTURE §6.9): a sample chip (sandbox.createSample, free), typed
// text or a spoken take (POST /api/voice/order?sandbox=1, from this page's own fetch so Vercel BotID's headers
// attach). The anonymous session starts at the first tap, never on page load. The mic sits behind a tap and
// asks permission only from the primer's button (V5), stops at 15 s, and the take goes to the server and is
// dropped there (no audio is stored). try_start fires on the first order of a visit, try_voice on every spoken
// one (G6). A draft opens /try/<id>.
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import { beacon } from "@/features/marketing/beacon";
import { loadVoiceRuntime } from "@/features/voice/useOrderRequest";
import { useMic, type MicEmptyReason } from "@/features/voice/useMic";
import { createLazyRecorder } from "@/lib/client/lazyRecorder";
import { micGate, micSupport, queryMicPermission, rememberedGrant, rememberGrant, requestMic, type MicPermission } from "@/lib/client/micPermission";
import type { MicProblem } from "@/lib/client/recorder";
import type { VoiceProblem } from "@/lib/client/voiceErrors";
import type { VoiceInput } from "@/lib/client/voiceOrder";
import type { DictKey } from "@/lib/i18n/getDict";
import { useT } from "@/lib/i18n/useT";
import { SANDBOX, type SandboxSampleId } from "@/lib/sandbox";
import { errorCode, sandboxErrorKey, tryProblemCopy } from "./copy";

const DEVICE_PROBLEMS: ReadonlySet<MicEmptyReason> = new Set(["no_device", "mic_busy", "insecure", "unsupported", "no_input"]);

/** The route's sandbox mode: the same path (BotID matches on it), with ?sandbox=1. */
const sandboxFetch: typeof fetch = (input, init) => fetch(`${typeof input === "string" ? input : input instanceof URL ? input.href : input.url}?sandbox=1`, init);

const PENDING_SAMPLE = "molbhav.trySample";
function rememberSample(id: SandboxSampleId) {
  try {
    sessionStorage.setItem(PENDING_SAMPLE, id);
  } catch {
    // private mode or storage off: the visitor taps again after signing in
  }
}
function forgetSample() {
  try {
    sessionStorage.removeItem(PENDING_SAMPLE);
  } catch {
    // nothing to forget
  }
}
function takeSample(): SandboxSampleId | null {
  try {
    const id = sessionStorage.getItem(PENDING_SAMPLE);
    sessionStorage.removeItem(PENDING_SAMPLE);
    return (id as SandboxSampleId | null) ?? null;
  } catch {
    return null;
  }
}

export type TryState =
  | { phase: "idle" }
  | { phase: "busy"; what: "sample" | "text" | "audio"; transcript?: string }
  | { phase: "error"; key: DictKey; retry: "resend" | "reload" | "again"; soon?: boolean; input: VoiceInput | null };

/**
 * Waits while the session is still being restored after the page loads (a slow phone can take seconds), up to
 * 10 s. Before this a signed-in visitor who tapped early was sent through Google again (2 Dec 2026).
 */
async function authSettled(pending: { current: boolean }): Promise<void> {
  for (let waited = 0; pending.current && waited < 10_000; waited += 100) await new Promise((r) => setTimeout(r, 100));
}

export function useTryOrder() {
  const { lang } = useT();
  const router = useRouter();
  const { signIn } = useAuthActions();
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth();
  const authed = useRef(isAuthenticated);
  const authPending = useRef(authLoading);
  useEffect(() => {
    authed.current = isAuthenticated;
    authPending.current = authLoading;
  }, [isAuthenticated, authLoading]);
  const createSample = useMutation(api.sandbox.createSample);
  const [state, setState] = useState<TryState>({ phase: "idle" });
  const started = useRef(false);
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);

  const recorder = useMemo(() => createLazyRecorder(() => loadVoiceRuntime().then((m) => m.createBrowserRecorder())), []);
  const [permission, setPermission] = useState<MicPermission>("unknown");
  const [primer, setPrimer] = useState<{ open: boolean; error: MicProblem | null; busy: boolean }>({ open: false, error: null, busy: false });
  useEffect(() => {
    let alive = true;
    void queryMicPermission().then((p) => {
      if (!alive) return;
      setPermission(p);
      if (p === "granted") rememberGrant(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  /**
   * R26: the demo needs a Google sign-in (no more anonymous sessions). Signed in: "ok". Not yet: the page goes to
   * Google and comes back to /try ("redirect"; the visitor taps again). "failed" when Google couldn't be opened.
   */
  const ensureSession = useCallback(async (): Promise<"ok" | "redirect" | "failed"> => {
    await authSettled(authPending);
    if (authed.current) return "ok";
    try {
      await signIn("google", { redirectTo: `${window.location.origin}/try` });
      return "redirect";
    } catch {
      return "failed";
    }
  }, [signIn]);

  const firstOrder = () => {
    if (started.current) return;
    started.current = true;
    beacon("try_start");
  };

  const fail = (problem: VoiceProblem, input: VoiceInput | null, noisy?: boolean) => {
    const copy = tryProblemCopy(problem, { noisy });
    setState({ phase: "error", key: copy.key, retry: copy.retry, soon: copy.soon, input });
  };

  const send = async (input: VoiceInput) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setState({ phase: "busy", what: input.kind, transcript: input.kind === "text" ? input.text : undefined });
    const session = await ensureSession();
    if (session === "redirect") return;
    if (session === "failed") return fail("unauthenticated", input);
    firstOrder();
    if (input.kind === "audio") beacon("try_voice");
    let mod: Awaited<ReturnType<typeof loadVoiceRuntime>>;
    try {
      mod = await loadVoiceRuntime();
    } catch {
      return fail("network", input);
    }
    const out = await mod.postVoiceOrder(input, {
      signal: c.signal,
      fetch: sandboxFetch,
      onTranscript: (text) => setState({ phase: "busy", what: input.kind, transcript: text }),
    });
    if (c.signal.aborted) return;
    if (out.kind === "draft") router.push(`/try/${out.orderId}`);
    else if (out.code === "aborted") setState({ phase: "idle" });
    else fail(out.code, input);
  };

  const sample = async (id: SandboxSampleId) => {
    if (state.phase === "busy") return;
    setState({ phase: "busy", what: "sample" });
    await authSettled(authPending);
    // The sample survives the Google sign-in round trip and starts by itself on return (audit, 2 Dec 2026).
    if (!authed.current) rememberSample(id);
    const session = await ensureSession();
    if (session === "redirect") return;
    forgetSample();
    if (session === "failed") return fail("unauthenticated", null);
    firstOrder();
    try {
      const orderId = await createSample({ sample: id, lang });
      router.push(`/try/${orderId}`);
    } catch (e) {
      setState({ phase: "error", key: sandboxErrorKey(errorCode(e)), retry: "again", input: null });
    }
  };

  // Back from Google with a sample the visitor tapped before signing in: start it now.
  const resumed = useRef(false);
  useEffect(() => {
    if (!isAuthenticated || resumed.current) return;
    const pending = takeSample();
    if (pending === null) return;
    resumed.current = true;
    // Next tick, so the screen's own first render settles before the order starts.
    const id = window.setTimeout(() => void sample(pending), 0);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the session arrives
  }, [isAuthenticated]);

  const mic = useMic({
    recorder,
    capMs: SANDBOX.capMs,
    processing: state.phase === "busy",
    beforeStart: () => {
      const gate = micGate(micSupport(), permission, rememberedGrant());
      if (!gate.start) {
        recorder.preload();
        setPrimer({ open: true, error: gate.error, busy: false });
        return false;
      }
      if (state.phase === "error") setState({ phase: "idle" });
      return true;
    },
    onClip: (clip) => void send({ kind: "audio", blob: clip.blob, mimeType: clip.mimeType, durationMs: clip.durationMs }),
    onEmpty: (reason) => {
      if (reason === "mic_blocked") {
        rememberGrant(false);
        setPermission("denied");
        setPrimer({ open: true, error: "mic_blocked", busy: false });
      } else if (DEVICE_PROBLEMS.has(reason)) {
        fail(reason as MicProblem, null);
      } else if (reason === "noSpeech" || reason === "cap") {
        fail("no_speech_take", null, recorder.isNoisy());
      }
    },
  });

  const allowMic = async () => {
    setPrimer((p) => ({ ...p, busy: true }));
    const r = await requestMic();
    if (r.ok) {
      setPermission("granted");
      setPrimer({ open: false, error: null, busy: false });
    } else {
      if (r.code === "mic_blocked") setPermission("denied");
      setPrimer({ open: true, error: r.code, busy: false });
    }
  };

  const retry = () => {
    if (state.phase !== "error") return;
    if (state.retry === "reload") window.location.reload();
    else if (state.retry === "resend" && state.input) void send(state.input);
    else setState({ phase: "idle" });
  };

  return {
    state,
    sample,
    sendText: (text: string) => {
      const clean = text.trim();
      if (clean !== "" && state.phase !== "busy") void send({ kind: "text", text: clean });
    },
    mic,
    primer,
    allowMic,
    closePrimer: () => setPrimer({ open: false, error: null, busy: false }),
    preloadMic: recorder.preload,
    retry,
    reset: () => setState({ phase: "idle" }),
  };
}
