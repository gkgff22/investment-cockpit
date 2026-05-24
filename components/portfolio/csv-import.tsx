'use client'
import { useRef, useState } from 'react'

export function CsvImport({ onImported }: { onImported: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<string | null>(null)

  async function handleFile(file: File) {
    setStatus('匯入中...')
    const text = await file.text()
    const res = await fetch('/api/holdings/import', {
      method: 'POST',
      body: text,
      headers: { 'Content-Type': 'text/plain' },
    })
    const json = await res.json()
    if (!res.ok) {
      setStatus(`錯誤：${json.error}`)
    } else {
      setStatus(`✓ 匯入 ${json.imported} 筆持倉`)
      onImported()
    }
  }

  return (
    <div
      className="border-2 border-dashed border-[#1e2530] rounded-lg p-6 text-center cursor-pointer hover:border-blue-500 transition-colors"
      onClick={() => inputRef.current?.click()}
      onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
    >
      <input ref={inputRef} type="file" accept=".csv" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
      <div className="text-2xl mb-2">📁</div>
      <div className="text-sm text-slate-400">
        拖曳 Firstrade CSV 到這裡，或點選上傳
      </div>
      {status && <div className="mt-2 text-xs text-emerald-400">{status}</div>}
    </div>
  )
}
