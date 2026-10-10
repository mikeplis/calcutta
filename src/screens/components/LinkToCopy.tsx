import { useState } from 'react'
import { Button, textInput } from './ui'

/** A link shown in full, with a button that copies it. */
export function LinkToCopy(props: { label: string; note: string; link: string }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')

  async function copy() {
    try {
      await navigator.clipboard.writeText(props.link)
      setCopied('yes')
    } catch {
      // Clipboard access can be refused. The link is on screen to copy by hand.
      setCopied('failed')
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-slate-200">{props.label}</span>
      <div className="flex gap-2">
        <input
          className={`${textInput} min-w-0 flex-1 py-2 text-sm`}
          value={props.link}
          readOnly
          aria-label={props.label}
          onFocus={(event) => event.target.select()}
        />
        <Button quiet className="shrink-0 py-2 text-sm" onClick={copy}>
          {copied === 'yes' ? 'Copied' : 'Copy'}
        </Button>
      </div>
      {copied === 'failed' && <p className="text-sm text-amber-300">Could not copy. Select the link and copy it by hand.</p>}
      <p className="text-sm text-slate-400">{props.note}</p>
    </div>
  )
}
