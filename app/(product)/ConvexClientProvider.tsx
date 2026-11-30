"use client";

import { ConvexAuthNextjsProvider } from "@convex-dev/auth/nextjs";
import { ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

// Created only when the backend address is set. Without it the product layout shows the "backend not set" page
// instead (BackendNotSet.tsx), so a copy started with no keys (docker compose up) never crashes on import.
const url = process.env.NEXT_PUBLIC_CONVEX_URL;
const convex = url ? new ConvexReactClient(url) : null;

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  if (convex === null) throw new Error("NEXT_PUBLIC_CONVEX_URL is not set");
  return <ConvexAuthNextjsProvider client={convex}>{children}</ConvexAuthNextjsProvider>;
}
