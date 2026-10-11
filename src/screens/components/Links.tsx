import type { Me } from '../../connection/connection'
import { adminLink, auctionLink } from '../../connection/links'
import { LinkToCopy } from './LinkToCopy'
import { Section } from './ui'

/**
 * The auction link and the admin link, each with a button that copies it, on
 * an admin device. It draws nothing on any other device, so a screen can
 * render it for everyone.
 *
 * The admin key is taken out of the address bar as soon as the admin link is
 * opened, so this is the only place an admin can get the admin link back. The
 * lobby shows it open. With `folded` it is one line until it is tapped, which
 * is how the auction page and the results page keep it out of the way.
 */
export function Links(props: { auctionId: string; me: Me; folded?: boolean }) {
  const { adminKey } = props.me
  if (adminKey === null) return null

  const origin = window.location.origin
  const links = (
    <>
      <LinkToCopy
        label="Auction link"
        note="Send this to everyone who is playing or watching."
        link={auctionLink(origin, props.auctionId)}
      />
      <LinkToCopy
        label="Admin link"
        note="Save this link somewhere safe and keep it private. Anyone who opens it becomes the admin of this auction, and it is how you become the admin again on another device."
        link={adminLink(origin, props.auctionId, adminKey)}
      />
    </>
  )
  if (!props.folded) return <Section title="Links">{links}</Section>

  return (
    <details className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <summary className="cursor-pointer text-sm font-semibold tracking-wide text-slate-400 uppercase">
        Auction link and admin link
      </summary>
      <div className="mt-3 flex flex-col gap-3">{links}</div>
    </details>
  )
}
