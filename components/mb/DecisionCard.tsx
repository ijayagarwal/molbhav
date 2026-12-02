// DecisionCard (R39). Props only. Under the winner: why this offer, in a few short lines (a tick for what is
// settled, a dot for what the confirm call will settle). The lines are built in code (lib/decision.ts).
import { CheckBold } from "./icons";

export interface DecisionCardLine {
  tone: "good" | "open";
  text: string;
}

export function DecisionCard({ title, lines }: { title: string; lines: DecisionCardLine[] }) {
  return (
    <section aria-labelledby="decision-title" className="flex flex-col gap-2 rounded-card border border-rule bg-card p-4">
      <h2 id="decision-title" className="font-display text-title-2">
        {title}
      </h2>
      <ul className="flex flex-col gap-1.5">
        {lines.map((l) => (
          <li key={l.text} className="flex items-start gap-2 text-body">
            {l.tone === "good" ? (
              <CheckBold aria-hidden="true" className="mt-1 size-4 shrink-0 text-hara" />
            ) : (
              <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink-2" />
            )}
            <span className="min-w-0">{l.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
