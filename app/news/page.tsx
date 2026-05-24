import { NewsWall } from '@/components/news/news-wall'

export default function NewsPage() {
  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-lg font-light text-slate-100 mb-1">持倉相關新聞</h1>
        <p className="text-[11px] uppercase tracking-widest text-slate-500">News Feed</p>
      </div>
      <NewsWall />
    </div>
  )
}
