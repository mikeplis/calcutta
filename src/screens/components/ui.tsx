// The few pieces every screen shares. Phone in portrait comes first: one
// narrow column, large tap targets.

import type { ButtonHTMLAttributes, ReactNode } from 'react'

export const textInput =
  'w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none'

export function Screen(props: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold break-words">{props.title}</h1>
        {props.subtitle !== undefined && <p className="text-slate-400">{props.subtitle}</p>}
      </header>
      {props.children}
    </main>
  )
}

export function Section(props: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <h2 className="text-sm font-semibold tracking-wide text-slate-400 uppercase">{props.title}</h2>
      {props.children}
    </section>
  )
}

export function Field(props: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm text-slate-300">{props.label}</span>
      {props.children}
    </label>
  )
}

export function ErrorMessage(props: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-lg border border-red-900 bg-red-950 px-3 py-2 text-sm text-red-200">
      {props.children}
    </p>
  )
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** True while the tap is being carried out. The button shows it and cannot be tapped again. */
  busy?: boolean
  busyLabel?: string
  quiet?: boolean
}

export function Button({ busy = false, busyLabel, quiet = false, children, className = '', ...rest }: ButtonProps) {
  const colours = quiet
    ? 'border border-slate-600 text-slate-100 active:bg-slate-800'
    : 'bg-sky-500 text-slate-950 active:bg-sky-400'
  return (
    <button
      {...rest}
      disabled={busy || rest.disabled}
      className={`rounded-lg px-4 py-3 text-base font-semibold transition active:scale-[0.98] disabled:opacity-60 ${colours} ${className}`}
    >
      {busy ? (busyLabel ?? children) : children}
    </button>
  )
}
