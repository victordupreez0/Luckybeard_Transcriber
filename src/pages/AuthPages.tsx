import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { Field } from '../components/Field'
import { Icon } from '../components/Icon'
import { Logo } from '../components/Logo'
import { authErrorMessage } from '../lib/auth'
import { errorProps, firstErrors, loginSchema, registerSchema } from '../lib/schemas'
import { supabase } from '../lib/supabase'

// What the server said: an error to show, a notice to show, or nothing (signed in).
type Outcome = { error?: string; notice?: string }

async function logIn(values: Record<string, string>): Promise<Outcome> {
  const { error } = await supabase.auth.signInWithPassword({ email: values.email, password: values.password })
  return error ? { error: authErrorMessage(error) } : {}
}

async function register(values: Record<string, string>): Promise<Outcome> {
  const { data, error } = await supabase.auth.signUp({
    email: values.email,
    password: values.password,
    options: { data: { display_name: values.name } }, // copied into profiles by a trigger
  })
  if (error) return { error: authErrorMessage(error) }
  // With email confirmation on, Supabase creates the user but no session yet.
  if (!data.session) return { notice: 'Check your inbox: we sent you a link to confirm your email.' }
  return {}
}

export function LoginPage() {
  const [params] = useSearchParams()
  return (
    <AuthLayout title="Welcome back" subtitle={<>New here? <Link to="/register" className="font-medium text-ink underline underline-offset-4">Create an account</Link></>}>
      {params.has('deleted') && (
        <p role="status" className="mb-6 rounded-xl border border-rule bg-paper px-4 py-3 text-sm text-ink-soft">
          Your account has been deleted and you’ve been signed out.
        </p>
      )}
      <AuthForm
        schema={loginSchema}
        action={logIn}
        submitLabel="Log in"
        busyLabel="Logging in…"
        fields={[
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', placeholder: 'name@company.com' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
        ]}
      />
    </AuthLayout>
  )
}

export function RegisterPage() {
  return (
    <AuthLayout title="Create your account" subtitle={<>Already have one? <Link to="/login" className="font-medium text-ink underline underline-offset-4">Log in</Link></>}>
      <AuthForm
        schema={registerSchema}
        action={register}
        submitLabel="Create account"
        busyLabel="Creating account…"
        fields={[
          { name: 'name', label: 'Your name', autoComplete: 'name', placeholder: 'Alex Morgan' },
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', placeholder: 'name@company.com' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' },
        ]}
      />
    </AuthLayout>
  )
}

interface FieldSpec { name: string; label: string; type?: string; autoComplete: string; placeholder?: string; hint?: string }

// Shared by login and register: inline errors per field, one form-level
// error for the server's answer, and no double submission.
function AuthForm(props: {
  schema: typeof loginSchema | typeof registerSchema
  action: (values: Record<string, string>) => Promise<Outcome>
  fields: FieldSpec[]
  submitLabel: string
  busyLabel: string
}) {
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  const [values, setValues] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    const result = props.schema.safeParse(values)
    if (!result.success) return setErrors(firstErrors(result.error))

    setSubmitting(true)
    setFormError(null)
    setNotice(null)
    const outcome = await props.action(result.data).catch(() => ({ error: 'Something went wrong. Check your connection and try again.' }) as Outcome)
    setSubmitting(false)
    if (outcome.error) return setFormError(outcome.error)
    if (outcome.notice) return setNotice(outcome.notice)
    navigate(from, { replace: true })
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {formError && <p role="alert" className="rounded-xl bg-flag/10 px-4 py-3 text-sm text-flag">{formError}</p>}
      {notice && <p role="status" className="rounded-xl border border-rule bg-paper px-4 py-3 text-sm text-ink-soft">{notice}</p>}
      {props.fields.map((f) => (
        <Field key={f.name} label={f.label} htmlFor={f.name} error={errors[f.name]} hint={f.hint}>
          <input
            id={f.name}
            type={f.type ?? 'text'}
            autoComplete={f.autoComplete}
            placeholder={f.placeholder}
            value={values[f.name] ?? ''}
            onChange={(e) => {
              setValues((v) => ({ ...v, [f.name]: e.target.value }))
              setErrors((er) => ({ ...er, [f.name]: undefined }))
            }}
            className="input"
            {...errorProps(f.name, errors[f.name])}
          />
        </Field>
      ))}
      <button type="submit" aria-busy={submitting} className="btn btn-primary w-full py-2.5">
        {submitting ? props.busyLabel : props.submitLabel}
      </button>
    </form>
  )
}

function AuthLayout(props: { title: string; subtitle: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Left: what the product does, shown rather than told */}
      <aside className="relative hidden overflow-hidden bg-ink p-12 text-card lg:flex lg:flex-col">
        <Logo light />
        <div className="my-auto max-w-lg">
          <h2 className="text-3xl leading-tight">Meeting notes you can check against what was said.</h2>
          <p className="mt-4 text-card/70">
            Paste a transcript and get a summary, decisions and tasks. Each one links back to the line it came from.
          </p>

          <div className="mt-10 space-y-3">
            <div className="rounded-2xl bg-card/[0.06] p-5 ring-1 ring-card/10">
              <p className="text-xs font-semibold text-card/60">Peter Daniels</p>
              <p className="mt-1 font-serif leading-relaxed">
                Lerato can you send me the revised quote by Thursday -{' '}
                <mark className="rounded bg-marker/90 px-1 text-ink">actually no, Wednesday</mark>
                
              </p>
            </div>
            <div className="ml-8 flex items-start gap-3 rounded-2xl bg-card p-4 text-ink shadow-2xl">
              <span className="mt-0.5 size-5 shrink-0 rounded-full border-[1.5px] border-ink-faint" />
              <div>
                <p className="text-sm font-medium">Send Peter the revised quote</p>
                <p className="mt-1 text-sm text-ink-soft">Lerato · Wed 25 Nov</p>
              </div>
            </div>
          </div>
        </div>
        <p className="flex items-center gap-2 text-sm text-card/50"><Icon name="lock" className="size-3.5" />Your sessions are private to you.</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm animate-rise">
          <div className="mb-10 lg:hidden"><Logo /></div>
          <h1 className="text-2xl">{props.title}</h1>
          <p className="mt-1.5 mb-8 text-sm text-ink-soft">{props.subtitle}</p>
          {props.children}
        </div>
      </main>
    </div>
  )
}
