"use client";

// "Pick a deal" on the landing (R33): one engine, many markets, shown as tabs. Each deal shows what the buyer says,
// what every seller is asked (the parts of the full price) and what the buyer gets back. Copy comes from the
// dictionary through props; no network, no Convex. Only the construction deal is live (the Jaipur pilot, G2);
// the rest are marked "next".
import { useRef, useState } from "react";
import { CheckBold, MicBold, PhoneBold } from "@/components/mb/icons";

export interface Deal {
  id: string;
  name: string;
  live: boolean;
  say: string;
  parts: string[];
  get: string;
}

export interface DealPickerProps {
  deals: Deal[];
  labels: { tabs: string; now: string; next: string; youSay: string; weAsk: string; youGet: string };
}

export function DealPicker({ deals, labels }: DealPickerProps) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const deal = deals[active]!;

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const j = (next + deals.length) % deals.length;
    setActive(j);
    tabs.current[j]?.focus();
  };

  const step = (n: number, label: string) => (
    <span className="flex items-center gap-2 font-mono text-meta uppercase tracking-[0.12em] text-ink-2">
      <span className="text-neel">{`0${n}`}</span>
      {label}
    </span>
  );

  return (
    <div className="flex flex-col overflow-hidden rounded-sheet border-2 border-ink bg-card shadow-paint-lg">
      <div role="tablist" aria-label={labels.tabs} className="flex gap-2 overflow-x-auto border-b-2 border-ink bg-paper p-3">
        {deals.map((d, i) => (
          <button
            key={d.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`deal-tab-${d.id}`}
            aria-selected={i === active}
            aria-controls="deal-panel"
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => onKey(e, i)}
            className={`inline-flex min-h-14 shrink-0 items-center gap-2 rounded-card px-4 text-label transition-colors motion-reduce:transition-none ${
              i === active ? "bg-ink text-paper" : "bg-card text-ink ring-1 ring-rule"
            }`}
          >
            {d.live ? <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-hara" /> : null}
            {d.name}
          </button>
        ))}
      </div>
      <div id="deal-panel" role="tabpanel" aria-labelledby={`deal-tab-${deal.id}`} className="grid gap-px bg-rule lg:grid-cols-3">
        <div className="flex flex-col gap-3 bg-card p-5 sm:p-6">
          {step(1, labels.youSay)}
          <p className="flex items-start gap-3 rounded-card bg-paper p-4 text-body-lg">
            <MicBold aria-hidden="true" className="mt-1 size-5 shrink-0 text-ink" />
            <span>{deal.say}</span>
          </p>
          <span className={`w-fit rounded-full px-3 py-1 text-meta ${deal.live ? "bg-hara text-paper" : "text-ink-2 ring-1 ring-rule"}`}>
            {deal.live ? labels.now : labels.next}
          </span>
        </div>
        <div className="flex flex-col gap-3 bg-card p-5 sm:p-6">
          {step(2, labels.weAsk)}
          <ul className="flex flex-wrap gap-2">
            {deal.parts.map((p) => (
              <li key={p} className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-haldi px-3 py-1.5 text-label text-ink">
                <PhoneBold aria-hidden="true" className="size-4" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3 bg-card p-5 sm:p-6">
          {step(3, labels.youGet)}
          <p className="flex items-start gap-3 text-body-lg">
            <CheckBold aria-hidden="true" className="mt-1 size-5 shrink-0 text-hara" />
            <span>{deal.get}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
