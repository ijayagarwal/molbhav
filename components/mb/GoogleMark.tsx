/**
 * Google's "G" mark, as Google's sign-in branding asks for: a third-party image asset, not our palette
 * (DESIGN.md §8, third-party marks). Decorative: the button's text says "Google".
 * A plain <img>: next/image would add ~5 KB of client JS to /app's signed-out first render for a 20 px SVG.
 */
export function GoogleMark({ className = "size-5 shrink-0" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- a fixed-size SVG needs no optimisation
  return <img src="/brand/google-g.svg" alt="" width={20} height={20} decoding="async" className={className} />;
}
