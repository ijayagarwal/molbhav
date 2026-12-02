import { CheckBold } from "./icons";

// SlotChecklist (DESIGN §11): four small chips, रेट · GST · भाड़ा · उधार, ✓ when known. Both modes (D7):
// live fills it from report_quote (provisional) and then from extraction.
// Phrasing content with no roles: on the phone it sits inside the row's button, where a checkbox role would be a
// control nested in a control. Each chip says its state in words for screen readers instead ("रेट मिला",
// "भाड़ा अभी बाकी"); the ✓ and the dot are decoration (audit, 2 Dec 2026).
export interface Slots {
  rate: boolean;
  gst: boolean;
  delivery: boolean;
  credit: boolean;
}

export interface SlotLabels extends Record<keyof Slots, string> {
  /** Read after a known slot's name: "मिला" / "known". */
  known: string;
  /** Read after a slot still to come: "अभी बाकी" / "not yet". */
  pending: string;
}

const ORDER: (keyof Slots)[] = ["rate", "gst", "delivery", "credit"];

export function SlotChecklist({ slots, labels }: { slots: Slots; labels: SlotLabels }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {ORDER.map((k, i) => (
        <span key={k} className={`inline-flex h-7 items-center gap-1 rounded-card border px-2 text-label ${slots[k] ? "border-ink bg-card text-ink" : "border-rule bg-card text-ink-3"}`}>
          {slots[k] ? <CheckBold className="size-3.5" /> : <span aria-hidden="true" className="size-1.5 rounded-full bg-ink-3" />}
          {labels[k]}
          <span className="sr-only">{` ${slots[k] ? labels.known : labels.pending}${i < ORDER.length - 1 ? "," : ""}`}</span>
        </span>
      ))}
    </span>
  );
}
