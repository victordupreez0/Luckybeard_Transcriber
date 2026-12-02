import { initials } from '../lib/format'

// Soft colour per name, the same name always gets the same colour.
const TONES = [
  'bg-[#e7e3ff] text-[#3d338c]',
  'bg-[#dbf1e6] text-[#1c573f]',
  'bg-[#fde4d7] text-[#83361a]',
  'bg-[#dde9fa] text-[#1d4675]',
  'bg-[#f8e0ec] text-[#77244c]',
]
const tone = (name: string) => TONES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length]

export function Avatar({ name, size = 'size-8' }: { name: string; size?: string }) {
  return (
    <span
      title={name}
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full text-[0.68rem] font-semibold ring-2 ring-card ${size} ${tone(name)}`}
    >
      {initials(name)}
    </span>
  )
}

