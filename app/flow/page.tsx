import { FlowChart } from '@/components/flow/flow-chart'

export default function FlowPage() {
  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="text-lg font-light text-slate-100 mb-1">ETF 資金流向</h1>
        <p className="text-[11px] uppercase tracking-widest text-slate-500">Money Flow · 日內淨流入 (USD Billions)</p>
      </div>
      <FlowChart />
    </div>
  )
}
