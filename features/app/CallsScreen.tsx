"use client";

// A closed order's calls (R43, DESIGN §12.10): an order that was cancelled or failed keeps what was said on its
// calls, so the contractor can still play a dealer his own words (recordings for 30 days, B6). Read only: the
// order's items and status, every finished call one card per dealer (CallNotesSection), and the way home.
import { useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { SecondaryButton } from "@/components/mb/Buttons";
import { api } from "@/convex/_generated/api";
import { useT } from "@/lib/i18n/useT";
import { itemsLabel } from "@/lib/orderLabel";
import { ORDER_STATUS_KEY } from "@/lib/orderRoute";
import { AppFrame } from "./AppFrame";
import { CallNotesSection } from "./CallNotesSection";
import { OrderLoading, OrderMissing } from "./OrderStates";
import { useOrderScreen } from "./useOrderScreen";

export function CallsScreen({ orderId }: { orderId: string }) {
  const { t } = useT();
  const router = useRouter();
  const order = useOrderScreen(orderId, "calls");
  const data = useQuery(api.board.get, order ? { orderId: order._id } : "skip");
  const contacts = useQuery(api.contacts.dealerContacts, order ? { orderId: order._id } : "skip");
  const back = { href: "/app", label: t("rail.home") };

  if (order === undefined || (order && data === undefined)) {
    return (
      <AppFrame back={back} title={t("placed.callsTitle")} phoneDock={null}>
        <OrderLoading />
      </AppFrame>
    );
  }
  if (order === null || !data) {
    return (
      <AppFrame back={back} title={t("placed.callsTitle")} phoneDock={null}>
        <OrderMissing />
      </AppFrame>
    );
  }

  const ranked = (data.order.ranking ?? []).flatMap((qid) => data.quotes.filter((q) => q._id === qid).map((q) => q.dealerId as string));
  const what = itemsLabel(data.order.items, t);
  return (
    // The phone's top bar names the order (the section's own heading says what the screen is); the desk has no top bar.
    <AppFrame back={back} title={what} phoneDock={null} mode={data.order.mode}>
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-title-1 max-lg:sr-only">{what}</h1>
        <p className="text-label text-ink-2">{t(ORDER_STATUS_KEY[order.status])}</p>
      </header>
      <CallNotesSection
        id="order-calls"
        heading={t("placed.callsTitle")}
        sub={t(data.order.mode === "sim" ? "placed.callsSubDemo" : "placed.callsSub")}
        calls={data.calls}
        dealers={data.dealers}
        contacts={contacts}
        dealerOrder={ranked}
        empty={<p className="rounded-card border border-rule bg-card p-4 text-body text-ink-2">{t("calls.empty")}</p>}
      />
      <SecondaryButton onClick={() => router.push("/app")}>{t("order.home")}</SecondaryButton>
    </AppFrame>
  );
}
