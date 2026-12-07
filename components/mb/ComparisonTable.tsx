import { formatPaise } from "@/lib/numbers";

// ComparisonTable (DESIGN §11): rows = dealers; columns = landed total, rate per unit, GST, delivery, credit,
// ETA. The winner row is highlighted. On a phone (below 640 px) each dealer is a card instead (R55: the
// sideways-scrolling table cut its rate column off at 360 px): name and total, every rate, then the terms.
// R50: every dealer's offer is a row, not only the comparable ones: an offer that still needs a check, or one set
// aside after a confirm call, carries a tag under the name (and a set-aside one is dimmed). With `onSelect`, the
// dealer cell is a button that opens that dealer's whole offer below the table (the screen draws it).

export interface ComparisonRow {
  id: string;
  name: string;
  badge?: string;
  /** Landed total in paise; null when the quote can't be compared (shown with its flag). */
  totalPaise: number | null;
  flag?: string;
  /** One line, or one line per item (e.g. the steel rate, then the cement rate). */
  rate: string | string[];
  /** Under the name: why this offer can't win yet ("जाँच बाकी"), or that it was set aside. */
  tag?: { label: string; tone: "bad" | "muted" };
  /** A set-aside offer: shown, but dimmed. */
  dim?: boolean;
  selected?: boolean;
  onSelect?: () => void;
  gst: string;
  delivery: string;
  credit: string;
  eta: string;
  winner?: boolean;
}

export interface ComparisonLabels {
  caption: string;
  /** The winner's word, so it isn't marked by colour alone ("सबसे सस्ता"). */
  best: string;
  dealer: string;
  total: string;
  rate: string;
  gst: string;
  delivery: string;
  credit: string;
  eta: string;
  /** Read out with the dealer button, e.g. "पूरा रेट देखिए". */
  select?: string;
}

export function ComparisonTable({ rows, labels }: { rows: ComparisonRow[]; labels: ComparisonLabels }) {
  return (
    <>
      <ComparisonCards rows={rows} labels={labels} />
      <div className="hidden sm:block">
        <ComparisonGrid rows={rows} labels={labels} />
      </div>
    </>
  );
}

/** Phones (R55): one card per dealer, the whole card a button when it opens the dealer's offer. */
function ComparisonCards({ rows, labels }: { rows: ComparisonRow[]; labels: ComparisonLabels }) {
  return (
    <ul className="flex flex-col gap-2 sm:hidden" aria-label={labels.caption}>
      {rows.map((r) => {
        const bg = r.winner ? "bg-haldi/30" : r.selected ? "bg-cement" : "bg-card";
        const rates = Array.isArray(r.rate) ? r.rate : [r.rate];
        // Each term with its column's name, since the card has no header row ("GST: अलग", "उधार: 7 दिन").
        const named = (label: string, value: string) => (value === "" || value === "—" || value === "?" ? "" : `${label}: ${value}`);
        const terms = [named(labels.gst, r.gst), named(labels.delivery, r.delivery), named(labels.credit, r.credit), r.eta].filter((x) => x !== "" && x !== "—");
        const body = (
          <>
            <span className="flex items-start justify-between gap-3">
              <span className="flex min-w-0 flex-col items-start">
                <span className="text-label">{r.name}</span>
                {r.winner ? <span className="text-meta font-ui-semibold">{labels.best}</span> : null}
                {r.badge ? <span className="text-meta text-ink-2">{r.badge}</span> : null}
                {r.tag ? <span className={`text-meta font-ui-semibold ${r.tag.tone === "bad" ? "text-lal" : "text-ink-2"}`}>{r.tag.label}</span> : null}
              </span>
              {r.totalPaise === null ? (
                <span className="shrink-0 text-label text-lal">{r.flag ?? "—"}</span>
              ) : (
                <span className={`shrink-0 whitespace-nowrap font-mono text-ledger font-semibold tabular-nums ${r.dim ? "line-through" : ""}`}>
                  {formatPaise(r.totalPaise)}
                </span>
              )}
            </span>
            <span className="flex flex-col gap-0.5 text-meta text-ink-2">
              {rates.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </span>
            {terms.length > 0 ? <span className="text-meta text-ink-2">{terms.join(" · ")}</span> : null}
            {r.onSelect && labels.select ? <span className="text-meta text-neel underline underline-offset-2">{labels.select}</span> : null}
          </>
        );
        const box = `flex w-full flex-col gap-2 rounded-card p-4 text-left ring-1 ring-rule ${bg} ${r.dim ? "text-ink-2" : ""}`;
        return (
          <li key={r.id} aria-current={r.winner ? "true" : undefined}>
            {r.onSelect ? (
              <button type="button" onClick={r.onSelect} aria-pressed={r.selected ?? false} className={`${box} min-h-14 touch-manipulation`}>
                {body}
              </button>
            ) : (
              <div className={box}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function ComparisonGrid({ rows, labels }: { rows: ComparisonRow[]; labels: ComparisonLabels }) {
  const head = "whitespace-nowrap px-3 py-2 text-left text-label text-ink-2";
  const cell = "whitespace-nowrap px-3 py-3 text-meta";
  return (
    <div className="overflow-x-auto rounded-card border border-rule bg-card [overscroll-behavior-x:contain]">
      <table className="w-full min-w-[640px] border-collapse">
        <caption className="sr-only">{labels.caption}</caption>
        <thead>
          <tr className="border-b border-rule">
            <th scope="col" className={`${head} sticky left-0 z-10 bg-card`}>
              {labels.dealer}
            </th>
            <th scope="col" className={`${head} text-right`}>
              {labels.total}
            </th>
            <th scope="col" className={head}>
              {labels.rate}
            </th>
            <th scope="col" className={head}>
              {labels.gst}
            </th>
            <th scope="col" className={head}>
              {labels.delivery}
            </th>
            <th scope="col" className={head}>
              {labels.credit}
            </th>
            <th scope="col" className={head}>
              {labels.eta}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const bg = r.winner ? "bg-haldi/30" : r.selected ? "bg-cement" : "bg-card";
            const who = (
              <>
                <span className="relative block truncate text-label">{r.name}</span>
                {r.winner ? <span className="relative inline-flex items-center gap-1 text-meta font-ui-semibold">{labels.best}</span> : null}
                {r.badge ? <span className="relative block text-meta text-ink-2">{r.badge}</span> : null}
                {r.tag ? <span className={`relative block text-meta font-ui-semibold ${r.tag.tone === "bad" ? "text-lal" : "text-ink-2"}`}>{r.tag.label}</span> : null}
                {r.onSelect && labels.select ? <span className="relative block text-meta text-neel underline underline-offset-2">{labels.select}</span> : null}
              </>
            );
            return (
              <tr key={r.id} className={`border-b border-rule last:border-b-0 ${bg} ${r.dim ? "text-ink-2" : ""}`} aria-current={r.winner ? "true" : undefined}>
                {/* The frozen cell must be opaque: card underneath, the winner's (or the open row's) wash on top. */}
                <th scope="row" className={`sticky left-0 z-10 max-w-[176px] bg-card text-left ${r.onSelect ? "p-0" : "px-3 py-3"}`}>
                  {r.winner ? <span aria-hidden="true" className="absolute inset-0 bg-haldi/30" /> : r.selected ? <span aria-hidden="true" className="absolute inset-0 bg-cement" /> : null}
                  {r.onSelect ? (
                    <button type="button" onClick={r.onSelect} aria-pressed={r.selected ?? false} className="relative block min-h-14 w-full px-3 py-3 text-left touch-manipulation">
                      {who}
                    </button>
                  ) : (
                    who
                  )}
                </th>
                <td className={`${cell} text-right`}>
                  {r.totalPaise === null ? (
                    <span className="text-label text-lal">{r.flag ?? "—"}</span>
                  ) : (
                    <span className={`font-mono text-ledger font-semibold tabular-nums ${r.dim ? "line-through" : ""}`}>{formatPaise(r.totalPaise).replace("₹", "")}</span>
                  )}
                </td>
                <td className={cell}>
                  {Array.isArray(r.rate) ? (
                    <span className="flex flex-col gap-1">
                      {r.rate.map((line) => (
                        <span key={line}>{line}</span>
                      ))}
                    </span>
                  ) : (
                    r.rate
                  )}
                </td>
                <td className={cell}>{r.gst}</td>
                <td className={cell}>{r.delivery}</td>
                <td className={cell}>{r.credit}</td>
                <td className={cell}>{r.eta}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
