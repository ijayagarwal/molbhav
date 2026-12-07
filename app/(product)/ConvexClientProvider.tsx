"use client";

import { ConvexAuthNextjsProvider } from "@convex-dev/auth/nextjs";
import { ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

// Created only when the backend address is set. Without it the product layout shows the "backend not set" page
// instead (BackendNotSet.tsx), so a copy started with no keys (docker compose up) never crashes on import.
const url = process.env.NEXT_PUBLIC_CONVEX_URL;
// initialAuthTokenReuse (R53): the session token the server hands over is fresh (proxy.ts refreshes an expired one
// on the request), so the client keeps it and refreshes it before it expires, instead of fetching a new token the
// moment the first one is confirmed, which sent a second Authenticate and re-ran every query on each app open.
const convex = url ? new ConvexReactClient(url, { initialAuthTokenReuse: true }) : null;

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  if (convex === null) throw new Error("NEXT_PUBLIC_CONVEX_URL is not set");
  return <ConvexAuthNextjsProvider client={convex}>{children}</ConvexAuthNextjsProvider>;
}
