interface Option<T> { value: T; label: string; count?: number }

// A pill toggle: pick one of a few options.
export function Segmented<T extends string>(props: { label: string; value: T; options: Option<T>[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={props.label} className="inline-flex max-w-full overflow-x-auto rounded-full border border-rule bg-paper-deep/70 p-1">
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={props.value === o.value}
          onClick={() => props.onChange(o.value)}
          className="rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap text-ink-soft transition hover:text-ink aria-pressed:bg-card aria-pressed:text-ink aria-pressed:shadow-[0_1px_3px_rgb(0_0_0/0.08)]"
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-xs tabular-nums text-ink-faint">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}
