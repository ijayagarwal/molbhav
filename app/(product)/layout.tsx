import { ConvexAuthNextjsServerProvider } from "@convex-dev/auth/nextjs/server";
import type { Metadata } from "next";
import { ServiceWorker } from "@/features/app/ServiceWorker";
import { BackendNotSet } from "./BackendNotSet";
import { ConvexClientProvider } from "./ConvexClientProvider";

// Product surfaces are never indexed (they hold sessions and private data).
export const metadata: Metadata = { robots: { index: false, follow: false } };

// The product surfaces (/app, /try, /present, /styleguide) get the Convex Auth + Convex providers (DECISIONS F2).
// Without the backend address (a copy started with no keys) they show a "backend not set" page instead of crashing.
export default function ProductLayout({ children }: { children: React.ReactNode }) {
  if (!process.env.NEXT_PUBLIC_CONVEX_URL) return <BackendNotSet />;
  return (
    <ConvexAuthNextjsServerProvider>
      <ConvexClientProvider>
        {/* Motion's provider lives in the order layout (app/order/[id]/layout.tsx) and on the styleguide pages. */}
        {children}
        <ServiceWorker />
      </ConvexClientProvider>
    </ConvexAuthNextjsServerProvider>
  );
}
