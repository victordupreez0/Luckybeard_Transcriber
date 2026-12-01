// The mark: an opening quotation mark on a scrap of paper.
// Verbatim = word for word; every note in the app is backed by a quote.
export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <rect x="1" y="1" width="24" height="24" rx="5" fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth="1.5" />
        <text x="13" y="33" textAnchor="middle" fontFamily="var(--font-serif)" fontSize="36" fill="var(--color-margin)">
          &ldquo;
        </text>
      </svg>
      <span className="font-serif text-2xl italic leading-none tracking-tight">Verbatim</span>
    </span>
  )
}
