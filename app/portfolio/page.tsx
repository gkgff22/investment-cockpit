'use client'
import { useState } from 'react'
import { HoldingsTable } from '@/components/portfolio/holdings-table'
import { CsvImport } from '@/components/portfolio/csv-import'

export default function PortfolioPage() {
  const [key, setKey] = useState(0)

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-lg font-light text-slate-100 mb-1">持倉管理</h1>
        <p className="text-[11px] uppercase tracking-widest text-slate-500">Portfolio</p>
      </div>
      <CsvImport onImported={() => setKey(k => k + 1)} />
      <HoldingsTable key={key} />
    </div>
  )
}
