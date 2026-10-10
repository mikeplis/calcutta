import { placeholderMessage } from './placeholder'

export function App() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 bg-slate-950 p-6 text-center text-slate-100">
      <h1 className="text-3xl font-semibold">Calcutta</h1>
      <p className="text-slate-400">{placeholderMessage()}</p>
    </main>
  )
}
