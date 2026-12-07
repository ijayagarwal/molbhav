"use client";

// /app (DESIGN §12.1, §12.2, R26): Google sign-in, then onboarding, then the founders' approval, then Home.
// Each screen loads on demand, so a first-time visitor's first load carries only sign-in and a returning one's
// only Home (DESIGN §20: /app under 200 KB). account.me is reactive: an approval opens Home without a reload.
//
// Speed (R53, "lag after Open App"): everything Home needs is asked for in the connection's FIRST batch (account,
// profile, orders; each is safe signed out), and the screen the visitor will most likely see starts downloading at
// once (`returning`: the server saw a session cookie). Before, Home asked account → profile → (load Home's code) →
// orders one after another, and the last one waited out the auth client's token refresh: about 2.4 s on a phone.
import { useQuery } from "convex/react";
import dynamic from "next/dynamic";
import { useEffect } from "react";
import { api } from "@/convex/_generated/api";
import { Loading } from "./AppLoading";

const loadHome = () => import("./HomeBody");
const loadSignIn = () => import("./SignInScreen");

const Onboarding = dynamic(() => import("./Onboarding").then((m) => m.Onboarding), { loading: Loading });
const HomeBody = dynamic(() => loadHome().then((m) => m.HomeBody), { loading: Loading });
const SignInScreen = dynamic(() => loadSignIn().then((m) => m.SignInScreen), { loading: Loading });
const PendingScreen = dynamic(() => import("./AccessScreens").then((m) => m.PendingScreen), { loading: Loading });
const BlockedScreen = dynamic(() => import("./AccessScreens").then((m) => m.BlockedScreen), { loading: Loading });

export function HomeScreen({ returning = false }: { returning?: boolean }) {
  const account = useQuery(api.account.me, {});
  const me = useQuery(api.contractors.me, {});
  // Not read here: it starts Home's (and the frame's) orders subscription with the first batch (R53).
  useQuery(api.orders.listMine, {});
  useEffect(() => {
    void (returning ? loadHome() : loadSignIn());
  }, [returning]);
  // No session cookie: the answer will be "signed out", so sign-in shows at once instead of after the round trip
  // to the backend (R53). If the answer differs after all, the screen follows it.
  if (account === undefined) return returning ? <Loading /> : <SignInScreen />;
  if (account === null) return <SignInScreen />;
  if (account.access === "blocked") return <BlockedScreen email={account.email} />;
  // An old anonymous session (before R26) carries on only if the founders already approved it.
  if (account.anonymous && account.access !== "approved") return <SignInScreen oldSession />;
  if (account.profile === null) return <Onboarding googleName={account.googleName} />;
  if (account.access === "pending") return <PendingScreen email={account.email} profile={account.profile} />;
  if (me === undefined || me === null) return <Loading />;
  return <HomeBody me={me} />;
}
