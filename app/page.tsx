import { PortfolioCard } from '@/components/dashboard/portfolio-card'
import { SectorHeatmapMini } from '@/components/dashboard/sector-heatmap-mini'
import { NewsFeedMini } from '@/components/dashboard/news-feed-mini'
import { MoneyFlowMini } from '@/components/dashboard/money-flow-mini'

export const revalidate = 3600  // revalidate every hour

export default function DashboardPage() {
  return (
    <div className="grid grid-cols-3 gap-3 h-full">
      {/* Row 1 */}
      <PortfolioCard />
      <SectorHeatmapMini />
      <NewsFeedMini />

      {/* Row 2 */}
      <MoneyFlowMini />
    </div>
  )
}
