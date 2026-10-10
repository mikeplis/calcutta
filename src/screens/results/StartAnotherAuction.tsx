import { goTo } from '../navigation'
import { Button, Section } from '../components/ui'

/** The admin's way back to the create page. The finished auction stays at its link. */
export function StartAnotherAuction() {
  return (
    <Section title="Another auction">
      <p className="text-sm text-slate-400">This auction stays at its link, results and all.</p>
      <Button quiet onClick={() => goTo('/')}>
        Create another auction
      </Button>
    </Section>
  )
}
