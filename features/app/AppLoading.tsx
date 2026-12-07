// The /app skeleton: shown by app/(product)/app/loading.tsx the moment "Open the app" is tapped, and by HomeScreen
// while its first answers or a screen's code are on the way (R53). Plain markup, no data, no client code.
function Skeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4 pt-2">
      {[48, 64, 160, 40, 40].map((h, i) => (
        <span key={i} className="block rounded-card bg-cement" style={{ height: h }} />
      ))}
    </div>
  );
}

export function Loading() {
  return (
    <main className="mx-auto w-full max-w-[640px] px-4 py-6" aria-busy="true">
      <Skeleton />
    </main>
  );
}
