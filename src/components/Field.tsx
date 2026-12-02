// A labelled form field with an optional hint and an inline error.
// The input inside should set aria-describedby={`${htmlFor}-error`} when invalid.
export function Field(props: { label: string; htmlFor: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={props.htmlFor} className="label">{props.label}</label>
      {props.children}
      {props.error ? (
        <p id={`${props.htmlFor}-error`} role="alert" className="mt-1.5 text-sm text-flag">{props.error}</p>
      ) : (
        props.hint && <p className="mt-1.5 text-sm text-ink-faint">{props.hint}</p>
      )}
    </div>
  )
}

