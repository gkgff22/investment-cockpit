import { CrowdingHeatmap } from '@/components/sectors/crowding-heatmap'

export default function SectorsPage() {
  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="text-lg font-light text-slate-100 mb-1">板塊擁擠度</h1>
        <p className="text-[11px] uppercase tracking-widest text-slate-500">Sector Crowding · 顏色代表歷史分位</p>
      </div>
      <CrowdingHeatmap />
    </div>
  )
}
