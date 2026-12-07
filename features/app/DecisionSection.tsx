"use client";

// "फ़ैसला क्यों" on Result (R39): why the winner wins and what the confirm call will settle, from lib/decision.ts.
// The winner's gaps come from the same follow-up status the "बाकी जानकारी" cards read, in the same words.
import { DecisionCard, type DecisionCardLine } from "@/components/mb/DecisionCard";
import type { Id } from "@/convex/_generated/dataModel";
import { decisionLines, type DecisionQuote } from "@/lib/decision";
import type { OrderItem } from "@/lib/domain";
import { useT } from "@/lib/i18n/useT";
import { formatPaise } from "@/lib/numbers";
import { useFollowUpStatus, useGapText } from "./FollowUpSection";

interface Props {
  orderId: Id<"orders">;
  items: OrderItem[];
  creditDaysWanted?: number;
  winner: DecisionQuote;
  ranked: DecisionQuote[];
  nameOf: (dealerId: string) => string;
}

/** At most this many open points in one line; the rest are in the call notes. */
const MAX_OPEN = 3;

export function DecisionSection({ orderId, items, creditDaysWanted, winner, ranked, nameOf }: Props) {
  const { t } = useT();
  const status = useFollowUpStatus(orderId);
  const gapText = useGapText(items, creditDaysWanted);
  const gaps = status === undefined ? undefined : (status.quotes.find((q) => q.quoteId === winner._id)?.gaps ?? []);
  const lines: DecisionCardLine[] = decisionLines(winner, ranked, gaps).map((l) => {
    switch (l.kind) {
      case "cheapest":
        return { tone: "good", text: t("decision.cheapest", { n: l.of }) };
      case "nearCheapest":
        return {
          tone: "good",
          text:
            l.reason === "credit"
              ? t("decision.nearCredit", { dealer: nameOf(l.dealerId), x: formatPaise(l.morePaise).replace("₹", ""), n: l.days })
              : t("decision.nearSooner", { dealer: nameOf(l.dealerId), x: formatPaise(l.morePaise).replace("₹", "") }),
        };
      case "only":
        return { tone: "good", text: t("decision.only") };
      case "vsNext":
        return { tone: "good", text: t("decision.vsNext", { dealer: nameOf(l.dealerId), x: formatPaise(l.lessPaise).replace("₹", "") }) };
      case "settled":
        return { tone: "good", text: t("decision.settled") };
      case "toConfirm": {
        const shown = l.gaps.slice(0, MAX_OPEN).map(gapText);
        return { tone: "open", text: t("decision.toConfirm", { list: shown.join("; ") + (l.gaps.length > MAX_OPEN ? " …" : "") }) };
      }
    }
  });
  if (lines.length === 0) return null;
  return <DecisionCard title={t("decision.title")} lines={lines} />;
}
