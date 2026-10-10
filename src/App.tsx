import { AuctionScreen } from './screens/AuctionScreen'
import { CreateAuctionScreen } from './screens/CreateAuctionScreen'
import { RecentAuctionsScreen } from './screens/RecentAuctionsScreen'
import { usePage } from './screens/navigation'

export function App() {
  const page = usePage()

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100">
      {page.page === 'create' && <CreateAuctionScreen />}
      {/* Keyed so that moving to another auction starts its screens afresh. */}
      {page.page === 'recent' && <RecentAuctionsScreen />}
      {page.page === 'auction' && (
        <AuctionScreen key={page.auctionId} auctionId={page.auctionId} adminKey={page.adminKey} />
      )}
    </div>
  )
}
