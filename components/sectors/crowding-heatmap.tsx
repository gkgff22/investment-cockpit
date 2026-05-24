'use client'
import { useState, useEffect } from 'react'
import type { SectorData } from '@/types'

function crowdingColor(percentile: number): string {
  if (percentile >= 80) return 'bg-red-950 border-red-900'
  if (percentile >= 60) return 'bg-orange-950 border-orange-900'
  if (percentile >= 40) return 'bg-yellow-950 border-yellow-900'
  if (percentile >= 20) return 'bg-blue-950 border-blue-900'
  return 'bg-cyan-950 border-cyan-900'
}

function crowdingLabel(percentile: number): { text: string; color: string } {
  if (percentile >= 80) return { text: '極高', color: 'text-red-400' }
  if (percentile >= 60) return { text: '偏高', color: 'text-orange-400' }
  if (percentile >= 40) return { text: '中等', color: 'text-yellow-400' }
  if (percentile >= 20) return { text: '偏低', color: 'text-blue-400' }
  return { text: '極低', color: 'text-cyan-400' }
}

export function CrowdingHeatmap() {
  const [sectors, setSectors] = useState<SectorData[]>([])

  useEffect(() => {
    fetch('/api/sectors').then(r => r.json()).then(setSectors)
  }, [])

  if (!sectors.length) {
    return <div className="text-slate-500 text-sm">載入中... 或尚未執行 sector-flow cron job</div>
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {sectors.map(s => {
        const label = crowdingLabel(s.percentile)
        return (
          <div key={s.id} className={`rounded-lg p-3 border ${crowdingColor(s.percentile)}`}>
            <div className="text-[10px] text-slate-400 mb-1">{s.sector}</div>
            <div className={`text-base font-medium ${label.color}`}>{label.text}</div>
            <div className={`text-[10px] ${label.color} opacity-70`}>{s.percentile}分位</div>
            <div className="text-[9px] text-slate-500 mt-1">
              流向: {s.flow_1d >= 0 ? '+' : ''}{s.flow_1d.toFixed(1)}B
            </div>
          </div>
        )
      })}
    </div>
  )
}
