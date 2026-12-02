"use client";

import { useMutation } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "@/convex/_generated/api";

// The server's time minus this device's, measured once per session (audit, 2 Dec 2026): sim lines and the undo
// window are timed by the server, so a phone a few seconds fast or slow must not skip or lag them.
let offsetMs = 0;
let syncing = false;

function useServerOffset() {
  const serverNow = useMutation(api.clock.now);
  useEffect(() => {
    if (syncing) return;
    syncing = true;
    const t0 = Date.now();
    serverNow({})
      .then((server) => {
        const t1 = Date.now();
        // The server read its clock about halfway through the round trip.
        offsetMs = server - Math.round((t0 + t1) / 2);
      })
      .catch(() => {
        syncing = false; // signed out or offline: keep the device clock and try again next time
      });
  }, [serverNow]);
}

/** A clock for screens that reveal scripted sim lines or count down (4 Hz is plenty for a 1 s timer), on server time. */
export function useNow(ms = 250) {
  useServerOffset();
  const [now, setNow] = useState(() => Date.now() + offsetMs);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now() + offsetMs), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}
