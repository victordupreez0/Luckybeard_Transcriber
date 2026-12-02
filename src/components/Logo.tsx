// The mark: an opening quotation mark on a dark tile.
// Verbatim = word for word; every note in the app is backed by a quote.
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
        <rect width="28" height="28" rx="8" fill={light ? 'var(--color-card)' : 'var(--color-ink)'} />
        <text x="14" y="34" textAnchor="middle" fontFamily="var(--font-serif)" fontSize="34" fill="var(--color-marker)">
          &ldquo;
        </text>
      </svg>
      <span className="text-[17px] leading-none font-semibold tracking-tight">Verbatim</span>
    </span>
  )
}
