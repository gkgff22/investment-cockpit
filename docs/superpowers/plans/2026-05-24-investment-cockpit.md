# Investment Cockpit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a personal investment monitoring dashboard — Vercel + Supabase — with portfolio tracking, news feed, sector heatmap, ETF money flow, and Telegram push alerts.

**Architecture:** Next.js 15 App Router on Vercel. Supabase Postgres stores holdings, news, and market snapshots. Vercel Cron Jobs run hourly data fetchers (Finnhub, Polygon.io, FRED). A Telegram bot webhook receives commands and fires push alerts via the alert-check cron.

**Tech Stack:** Next.js 15 · TypeScript · Tailwind CSS · shadcn/ui · Recharts · Supabase (@supabase/ssr) · ky · papaparse · node-telegram-bot-api

---

## File Map

```
investment-cockpit/
├── app/
│   ├── layout.tsx                        # Shell: sidebar + topbar
│   ├── page.tsx                          # Dashboard (main)
│   ├── portfolio/page.tsx
│   ├── news/page.tsx
│   ├── sectors/page.tsx
│   ├── flow/page.tsx
│   └── api/
│       ├── holdings/route.ts             # GET list, POST add
│       ├── holdings/import/route.ts      # POST CSV import
│       ├── news/route.ts                 # GET paginated news
│       ├── sectors/route.ts              # GET latest sector_data
│       ├── flow/route.ts                 # GET ETF flow snapshots
│       ├── telegram/webhook/route.ts     # POST Telegram events
│       └── cron/
│           ├── price-sync/route.ts
│           ├── news-fetch/route.ts
│           ├── sector-flow/route.ts
│           ├── macro-fetch/route.ts
│           ├── alert-check/route.ts
│           └── calendar-sync/route.ts
├── components/
│   ├── layout/
│   │   ├── sidebar.tsx
│   │   └── topbar.tsx
│   ├── dashboard/
│   │   ├── portfolio-card.tsx
│   │   ├── sector-heatmap-mini.tsx
│   │   ├── news-feed-mini.tsx
│   │   ├── money-flow-mini.tsx
│   │   └── calendar-widget.tsx
│   ├── portfolio/
│   │   ├── holdings-table.tsx
│   │   └── csv-import.tsx
│   ├── news/news-wall.tsx
│   ├── sectors/crowding-heatmap.tsx
│   └── flow/flow-chart.tsx
├── lib/
│   ├── supabase.ts                       # createClient / createServiceClient
│   ├── api/
│   │   ├── finnhub.ts
│   │   ├── polygon.ts
│   │   └── fred.ts
│   ├── telegram.ts                       # sendMessage + command dispatch
│   ├── cron/
│   │   ├── price-sync.ts
│   │   ├── news-fetch.ts
│   │   ├── sector-flow.ts
│   │   ├── macro-fetch.ts
│   │   ├── alert-check.ts
│   │   └── calendar-sync.ts
│   └── utils/
│       ├── crowding.ts                   # RSI + crowding score
│       └── csv.ts                        # Firstrade CSV parser
├── types/index.ts
├── supabase/migrations/0001_initial.sql
├── vercel.json
└── .env.local
```

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `tailwind.config.ts`, `vercel.json`, `.env.local`

- [ ] **Step 1: Bootstrap Next.js 15**

```bash
cd /Users/yaoyunchang/Projects/investment-cockpit
npx create-next-app@latest . --typescript --tailwind --eslint --app --no-src-dir --import-alias="@/*" --no-turbopack
```

When prompted, confirm all defaults. This generates `app/`, `components/`, `public/`, `tailwind.config.ts`, `tsconfig.json`.

- [ ] **Step 2: Install dependencies**

```bash
npm install @supabase/supabase-js @supabase/ssr ky papaparse recharts node-telegram-bot-api
npm install -D @types/papaparse @types/node-telegram-bot-api
```

- [ ] **Step 3: Init shadcn/ui**

```bash
npx shadcn@latest init
```

Choose: Style → Default, Base color → Slate, CSS variables → yes.

```bash
npx shadcn@latest add button card badge table tabs scroll-area input label dialog
```

- [ ] **Step 4: Configure Tailwind for dark theme**

Replace the contents of `tailwind.config.ts`:

```typescript
import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        surface: '#131720',
        'surface-2': '#1e2530',
        'surface-3': '#0d0f14',
      },
    },
  },
  plugins: [],
}
export default config
```

- [ ] **Step 5: Add dark background to globals**

In `app/globals.css`, after the existing `@tailwind` directives, add:

```css
body {
  @apply bg-[#0d0f14] text-slate-200;
}
```

- [ ] **Step 6: Create `.env.local`**

```bash
cat > .env.local << 'EOF'
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
FINNHUB_API_KEY=
POLYGON_API_KEY=
FRED_API_KEY=
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
CRON_SECRET=local-dev-secret
EOF
```

- [ ] **Step 7: Create `vercel.json`**

```json
{
  "crons": [
    { "path": "/api/cron/price-sync",   "schedule": "0 * * * *"   },
    { "path": "/api/cron/news-fetch",   "schedule": "0 * * * *"   },
    { "path": "/api/cron/sector-flow",  "schedule": "0 */6 * * *" },
    { "path": "/api/cron/macro-fetch",  "schedule": "0 9 * * *"   },
    { "path": "/api/cron/alert-check",  "schedule": "0 * * * *"   },
    { "path": "/api/cron/calendar-sync","schedule": "0 9 * * 1"   }
  ]
}
```

- [ ] **Step 8: Verify dev server starts**

```bash
npm run dev
```

Expected: `▲ Next.js 15.x.x · Local: http://localhost:3000` with no errors.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: scaffold Next.js 15 + Tailwind + shadcn/ui"
```

---

## Task 2: TypeScript Types

**Files:**
- Create: `types/index.ts`

- [ ] **Step 1: Write `types/index.ts`**

```typescript
export interface Holding {
  id: string
  ticker: string
  company_name: string | null
  shares: number
  cost_basis: number        // per share
  current_price: number | null
  sector: string | null
  updated_at: string
}

export interface HoldingWithPL extends Holding {
  market_value: number
  gain_loss: number
  gain_loss_pct: number
}

export interface NewsItem {
  id: string
  headline: string
  summary: string | null
  tickers: string[]
  category: 'earnings' | 'macro' | 'fed' | 'holding'
  source: string | null
  url: string
  published_at: string
  created_at: string
}

export interface MarketSnapshot {
  id: string
  type: 'etf_flow' | 'fear_greed' | 'macro'
  key: string
  value: Record<string, unknown>
  fetched_at: string
}

export interface SectorData {
  id: string
  sector: string
  etf_ticker: string | null
  crowding_score: number
  percentile: number
  flow_1d: number
  snapshot_at: string
}

export interface Alert {
  id: string
  type: 'price_drop' | 'earnings_eve' | 'fed_eve' | 'sector_high'
  ticker: string | null
  condition: Record<string, unknown>
  enabled: boolean
  last_fired_at: string | null
}

export interface CalendarEvent {
  id: string
  type: 'earnings' | 'fed' | 'macro'
  ticker: string | null
  title: string
  event_date: string
  notified: boolean
}

// Finnhub quote response
export interface FinnhubQuote {
  c: number   // current price
  d: number   // change
  dp: number  // percent change
  h: number   // high
  l: number   // low
  o: number   // open
  pc: number  // previous close
}

// ETF flow data stored in market_snapshots.value
export interface EtfFlowValue {
  ticker: string
  flow_1d: number   // net flow in USD billions
  volume: number
  close: number
  prev_close: number
}
```

- [ ] **Step 2: Commit**

```bash
git add types/index.ts
git commit -m "feat: add shared TypeScript types"
```

---

## Task 3: Supabase Setup

**Files:**
- Create: `supabase/migrations/0001_initial.sql`, `lib/supabase.ts`

- [ ] **Step 1: Create Supabase project**

Go to https://supabase.com → New project. Note your project URL and anon/service role keys. Fill `.env.local`.

- [ ] **Step 2: Write migration SQL**

Create `supabase/migrations/0001_initial.sql`:

```sql
-- holdings
CREATE TABLE holdings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticker        text NOT NULL,
  company_name  text,
  shares        numeric NOT NULL,
  cost_basis    numeric NOT NULL,
  current_price numeric,
  sector        text,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- news_items
CREATE TABLE news_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  headline     text NOT NULL,
  summary      text,
  tickers      text[] NOT NULL DEFAULT '{}',
  category     text NOT NULL CHECK (category IN ('earnings','macro','fed','holding')),
  source       text,
  url          text NOT NULL,
  published_at timestamptz NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE(url)
);
CREATE INDEX news_tickers_idx ON news_items USING GIN (tickers);
CREATE INDEX news_published_idx ON news_items (published_at DESC);

-- market_snapshots
CREATE TABLE market_snapshots (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type       text NOT NULL CHECK (type IN ('etf_flow','fear_greed','macro')),
  key        text NOT NULL,
  value      jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX snapshots_type_key_idx ON market_snapshots (type, key, fetched_at DESC);

-- sector_data
CREATE TABLE sector_data (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sector         text NOT NULL,
  etf_ticker     text,
  crowding_score numeric NOT NULL DEFAULT 0,
  percentile     numeric NOT NULL DEFAULT 0,
  flow_1d        numeric NOT NULL DEFAULT 0,
  snapshot_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sector_snapshot_idx ON sector_data (sector, snapshot_at DESC);

-- alerts
CREATE TABLE alerts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type          text NOT NULL CHECK (type IN ('price_drop','earnings_eve','fed_eve','sector_high')),
  ticker        text,
  condition     jsonb NOT NULL DEFAULT '{}',
  enabled       boolean NOT NULL DEFAULT true,
  last_fired_at timestamptz
);

-- events_calendar
CREATE TABLE events_calendar (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type       text NOT NULL CHECK (type IN ('earnings','fed','macro')),
  ticker     text,
  title      text NOT NULL,
  event_date date NOT NULL,
  notified   boolean NOT NULL DEFAULT false
);
CREATE INDEX calendar_date_idx ON events_calendar (event_date);
CREATE UNIQUE INDEX calendar_ticker_date_idx ON events_calendar (ticker, event_date) WHERE ticker IS NOT NULL;

-- Seed default alerts
INSERT INTO alerts (type, ticker, condition) VALUES
  ('price_drop',   null, '{"threshold": -0.03}'),
  ('earnings_eve', null, '{"hours_before": 24}'),
  ('fed_eve',      null, '{"hours_before": 48}'),
  ('sector_high',  null, '{"percentile_threshold": 90}');
```

- [ ] **Step 3: Apply migration via Supabase dashboard**

In Supabase dashboard → SQL Editor → paste the migration SQL → Run.

Verify in Table Editor that all 6 tables exist and alerts has 4 seeded rows.

- [ ] **Step 4: Write `lib/supabase.ts`**

```typescript
import { createBrowserClient, createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export async function createServerSupabaseClient() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )
}

// Elevated privileges — only use in cron jobs and server actions
export function createServiceClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { cookies: { getAll: () => [], setAll: () => {} } }
  )
}
```

- [ ] **Step 5: Commit**

```bash
git add supabase/ lib/supabase.ts
git commit -m "feat: Supabase schema + client helpers"
```

---

## Task 4: External API Wrappers

**Files:**
- Create: `lib/api/finnhub.ts`, `lib/api/polygon.ts`, `lib/api/fred.ts`

- [ ] **Step 1: Write `lib/api/finnhub.ts`**

```typescript
import ky from 'ky'
import type { FinnhubQuote } from '@/types'

const BASE = 'https://finnhub.io/api/v1'
const TOKEN = process.env.FINNHUB_API_KEY!

function api() {
  return ky.create({ prefixUrl: BASE, searchParams: { token: TOKEN }, timeout: 10000 })
}

export async function getQuote(ticker: string): Promise<FinnhubQuote> {
  return api().get('quote', { searchParams: { symbol: ticker } }).json<FinnhubQuote>()
}

export interface FinnhubNewsItem {
  id: string
  headline: string
  summary: string
  source: string
  url: string
  datetime: number  // unix timestamp
  related: string   // comma-separated tickers
  category: string
}

export async function getCompanyNews(ticker: string, from: string, to: string): Promise<FinnhubNewsItem[]> {
  // from/to: 'YYYY-MM-DD'
  return api().get('company-news', {
    searchParams: { symbol: ticker, from, to }
  }).json<FinnhubNewsItem[]>()
}

export interface FinnhubEarningsEvent {
  date: string        // 'YYYY-MM-DD'
  symbol: string
  epsEstimate: number | null
  hour: string        // 'bmo' | 'amc' | 'dmh'
}

export async function getEarningsCalendar(from: string, to: string): Promise<FinnhubEarningsEvent[]> {
  const res = await api().get('calendar/earnings', {
    searchParams: { from, to }
  }).json<{ earningsCalendar: FinnhubEarningsEvent[] }>()
  return res.earningsCalendar ?? []
}

// Delay helper for rate limiting
export function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
```

- [ ] **Step 2: Write `lib/api/polygon.ts`**

```typescript
import ky from 'ky'

const BASE = 'https://api.polygon.io'
const KEY = process.env.POLYGON_API_KEY!

function api() {
  return ky.create({ prefixUrl: BASE, searchParams: { apiKey: KEY }, timeout: 15000 })
}

export interface PolygonBar {
  t: number   // timestamp ms
  o: number   // open
  h: number   // high
  l: number   // low
  c: number   // close
  v: number   // volume
}

// Fetch daily OHLCV bars for a ticker
export async function getDailyBars(ticker: string, from: string, to: string): Promise<PolygonBar[]> {
  // from/to: 'YYYY-MM-DD'
  const res = await api().get(`v2/aggs/ticker/${ticker}/range/1/day/${from}/${to}`).json<{
    results: PolygonBar[]
    status: string
  }>()
  return res.results ?? []
}

export interface PolygonNewsItem {
  id: string
  title: string
  description: string
  article_url: string
  published_utc: string
  tickers: string[]
  publisher: { name: string }
}

// Fetch news for a ticker
export async function getTickerNews(ticker: string): Promise<PolygonNewsItem[]> {
  const res = await api().get('v2/reference/news', {
    searchParams: { ticker, limit: '10', order: 'desc' }
  }).json<{ results: PolygonNewsItem[] }>()
  return res.results ?? []
}

// Fetch previous day's grouped data (all tickers — used for ETF flow proxy)
export async function getGroupedDaily(date: string): Promise<{ T: string; v: number; c: number; o: number }[]> {
  // date: 'YYYY-MM-DD'
  const res = await api().get(`v2/aggs/grouped/locale/us/market/stocks/${date}`).json<{
    results: { T: string; v: number; c: number; o: number }[]
  }>()
  return res.results ?? []
}
```

- [ ] **Step 3: Write `lib/api/fred.ts`**

```typescript
import ky from 'ky'

const BASE = 'https://api.stlouisfed.org/fred'
const KEY = process.env.FRED_API_KEY!

interface FredObservation {
  date: string
  value: string
}

export async function getLatestObservation(seriesId: string): Promise<{ date: string; value: number } | null> {
  const res = await ky.get(`${BASE}/series/observations`, {
    searchParams: {
      series_id: seriesId,
      api_key: KEY,
      file_type: 'json',
      sort_order: 'desc',
      limit: '1',
    },
    timeout: 10000,
  }).json<{ observations: FredObservation[] }>()

  const obs = res.observations?.[0]
  if (!obs || obs.value === '.') return null
  return { date: obs.date, value: parseFloat(obs.value) }
}

// Series IDs we care about
export const FRED_SERIES = {
  FED_FUNDS_RATE: 'FEDFUNDS',
  CPI_YOY: 'CPIAUCSL',
  UNEMPLOYMENT: 'UNRATE',
  GDP_GROWTH: 'A191RL1Q225SBEA',
} as const
```

- [ ] **Step 4: Commit**

```bash
git add lib/api/
git commit -m "feat: Finnhub, Polygon.io, and FRED API wrappers"
```

---

## Task 5: CSV Parsing Utility

**Files:**
- Create: `lib/utils/csv.ts`, `lib/utils/csv.test.ts`

- [ ] **Step 1: Install Jest + ts-jest**

```bash
npm install -D jest ts-jest @types/jest jest-environment-node
```

Add to `package.json`:

```json
"jest": {
  "preset": "ts-jest",
  "testEnvironment": "node",
  "moduleNameMapper": { "^@/(.*)$": "<rootDir>/$1" }
},
"scripts": {
  "test": "jest"
}
```

- [ ] **Step 2: Write failing test `lib/utils/csv.test.ts`**

```typescript
import { parseFirstradeCSV } from './csv'

const SAMPLE_CSV = `Account Number,Symbol,Description,Quantity,Price,Amount,Cost,Gain/Loss %,Gain/Loss Amount,Value
12345678,AAPL,"APPLE INC",10.00,182.52,"1,825.20","1,500.00",21.68%,"325.20","1,825.20"
12345678,NVDA,"NVIDIA CORP",5.00,890.00,"4,450.00","2,000.00",122.5%,"2,450.00","4,450.00"
`

test('parses Firstrade CSV into holdings', () => {
  const result = parseFirstradeCSV(SAMPLE_CSV)
  expect(result).toHaveLength(2)
  expect(result[0]).toMatchObject({
    ticker: 'AAPL',
    company_name: 'APPLE INC',
    shares: 10,
    cost_basis: 150,  // cost per share = 1500 / 10
  })
  expect(result[1]).toMatchObject({
    ticker: 'NVDA',
    shares: 5,
    cost_basis: 400,  // 2000 / 5
  })
})

test('ignores rows with empty or invalid symbol', () => {
  const csv = `Symbol,Quantity,Cost\n,10,1000\nCASH,1,1000\nAAPL,5,750\n`
  const result = parseFirstradeCSV(csv)
  expect(result).toHaveLength(1)
  expect(result[0].ticker).toBe('AAPL')
})
```

- [ ] **Step 3: Run test, verify it fails**

```bash
npx jest lib/utils/csv.test.ts
```

Expected: `Cannot find module './csv'`

- [ ] **Step 4: Write `lib/utils/csv.ts`**

```typescript
import Papa from 'papaparse'

interface CsvRow {
  Symbol?: string
  Description?: string
  Quantity?: string
  Cost?: string
  [key: string]: string | undefined
}

export interface ParsedHolding {
  ticker: string
  company_name: string
  shares: number
  cost_basis: number  // per share
}

export function parseFirstradeCSV(csvText: string): ParsedHolding[] {
  const { data } = Papa.parse<CsvRow>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: h => h.trim(),
  })

  return data.flatMap(row => {
    const ticker = row['Symbol']?.trim()
    // Skip empty symbols, cash, and money market entries
    if (!ticker || /^(CASH|--|MM|FDRXX)/.test(ticker)) return []

    const shares = parseFloat((row['Quantity'] ?? '').replace(/,/g, ''))
    const totalCost = parseFloat((row['Cost'] ?? '').replace(/[,$]/g, ''))

    if (!isFinite(shares) || shares <= 0) return []
    if (!isFinite(totalCost) || totalCost <= 0) return []

    return [{
      ticker,
      company_name: (row['Description'] ?? ticker).trim(),
      shares,
      cost_basis: totalCost / shares,
    }]
  })
}
```

- [ ] **Step 5: Run test, verify it passes**

```bash
npx jest lib/utils/csv.test.ts
```

Expected: `PASS lib/utils/csv.test.ts · 2 tests passed`

- [ ] **Step 6: Commit**

```bash
git add lib/utils/csv.ts lib/utils/csv.test.ts package.json
git commit -m "feat: Firstrade CSV parser with tests"
```

---

## Task 6: Crowding Score Utility

**Files:**
- Create: `lib/utils/crowding.ts`, `lib/utils/crowding.test.ts`

- [ ] **Step 1: Write failing test `lib/utils/crowding.test.ts`**

```typescript
import { calculateRSI, normalizeTo100, computeCrowdingScore } from './crowding'

test('RSI returns 50 when insufficient data', () => {
  expect(calculateRSI([100, 101, 99], 14)).toBe(50)
})

test('RSI returns 100 for all-up series', () => {
  const closes = Array.from({ length: 20 }, (_, i) => 100 + i)
  expect(calculateRSI(closes, 14)).toBe(100)
})

test('RSI returns 0 for all-down series', () => {
  const closes = Array.from({ length: 20 }, (_, i) => 100 - i)
  expect(calculateRSI(closes, 14)).toBe(0)
})

test('normalizeTo100 scales value to 0–100 given history', () => {
  expect(normalizeTo100(5, [0, 10])).toBe(50)
  expect(normalizeTo100(0, [0, 10])).toBe(0)
  expect(normalizeTo100(10, [0, 10])).toBe(100)
})

test('computeCrowdingScore returns weighted average', () => {
  // rsi=80, relStrength=70, flow=60 → 80*0.4 + 70*0.3 + 60*0.3 = 32+21+18 = 71
  expect(computeCrowdingScore(80, 70, 60)).toBeCloseTo(71)
})
```

- [ ] **Step 2: Run test, verify it fails**

```bash
npx jest lib/utils/crowding.test.ts
```

Expected: `Cannot find module './crowding'`

- [ ] **Step 3: Write `lib/utils/crowding.ts`**

```typescript
// RSI(period) from an array of closing prices (oldest first)
export function calculateRSI(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50

  let gains = 0
  let losses = 0

  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1]
    if (diff > 0) gains += diff
    else losses += Math.abs(diff)
  }

  const avgGain = gains / period
  const avgLoss = losses / period

  if (avgLoss === 0) return 100
  if (avgGain === 0) return 0

  const rs = avgGain / avgLoss
  return 100 - 100 / (1 + rs)
}

// Scale a value to 0–100 within a history range
export function normalizeTo100(value: number, history: number[]): number {
  if (history.length === 0) return 50
  const min = Math.min(...history)
  const max = Math.max(...history)
  if (max === min) return 50
  return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))
}

// Percentile rank of value within history (0–100)
export function percentileRank(value: number, history: number[]): number {
  if (history.length === 0) return 50
  const below = history.filter(v => v < value).length
  return Math.round((below / history.length) * 100)
}

// Weighted crowding score: RSI 40% + relative strength 30% + flow 30%
export function computeCrowdingScore(
  rsi: number,           // 0–100
  relStrength: number,   // 0–100 (30-day return vs SPY, normalized)
  flowNormalized: number // 0–100 (5-day net flow, normalized)
): number {
  return rsi * 0.4 + relStrength * 0.3 + flowNormalized * 0.3
}
```

- [ ] **Step 4: Run test, verify it passes**

```bash
npx jest lib/utils/crowding.test.ts
```

Expected: `PASS lib/utils/crowding.test.ts · 5 tests passed`

- [ ] **Step 5: Commit**

```bash
git add lib/utils/crowding.ts lib/utils/crowding.test.ts
git commit -m "feat: RSI + crowding score utilities with tests"
```

---

## Task 7: Cron — Price Sync & News Fetch

**Files:**
- Create: `lib/cron/price-sync.ts`, `lib/cron/news-fetch.ts`
- Create: `app/api/cron/price-sync/route.ts`, `app/api/cron/news-fetch/route.ts`

- [ ] **Step 1: Write cron auth helper (inline in each route)**

All cron routes use this pattern to validate Vercel's injected secret:

```typescript
// At the top of every cron route handler:
const authHeader = request.headers.get('authorization')
if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}
```

- [ ] **Step 2: Write `lib/cron/price-sync.ts`**

```typescript
import { createServiceClient } from '@/lib/supabase'
import { getQuote, sleep } from '@/lib/api/finnhub'

export async function runPriceSync(): Promise<{ updated: number }> {
  const supabase = createServiceClient()

  const { data: holdings, error } = await supabase
    .from('holdings')
    .select('id, ticker')

  if (error) throw new Error(`Failed to fetch holdings: ${error.message}`)
  if (!holdings?.length) return { updated: 0 }

  let updated = 0

  for (const holding of holdings) {
    try {
      const quote = await getQuote(holding.ticker)

      await supabase
        .from('holdings')
        .update({ current_price: quote.c, updated_at: new Date().toISOString() })
        .eq('id', holding.id)

      updated++
      await sleep(200)  // Finnhub free: 60 req/min
    } catch (err) {
      console.error(`price-sync failed for ${holding.ticker}:`, err)
    }
  }

  return { updated }
}
```

- [ ] **Step 3: Write `app/api/cron/price-sync/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { runPriceSync } from '@/lib/cron/price-sync'

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const result = await runPriceSync()
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    console.error('price-sync error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
```

- [ ] **Step 4: Write `lib/cron/news-fetch.ts`**

```typescript
import { createServiceClient } from '@/lib/supabase'
import { getCompanyNews, sleep, type FinnhubNewsItem } from '@/lib/api/finnhub'
import { getTickerNews, type PolygonNewsItem } from '@/lib/api/polygon'
import type { NewsItem } from '@/types'

function toDateString(daysAgo: number): string {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString().split('T')[0]
}

function classifyCategory(item: FinnhubNewsItem | PolygonNewsItem): NewsItem['category'] {
  const text = ('headline' in item ? item.headline : item.title).toLowerCase()
  if (/earnings|eps|revenue|quarterly|profit/.test(text)) return 'earnings'
  if (/fed|fomc|federal reserve|interest rate|powell/.test(text)) return 'fed'
  if (/cpi|inflation|gdp|unemployment|jobs|macro/.test(text)) return 'macro'
  return 'holding'
}

export async function runNewsFetch(): Promise<{ inserted: number }> {
  const supabase = createServiceClient()

  const { data: holdings } = await supabase.from('holdings').select('ticker')
  const tickers = [...new Set(holdings?.map(h => h.ticker) ?? [])]

  if (!tickers.length) return { inserted: 0 }

  const from = toDateString(2)
  const to = toDateString(0)
  const rows: Omit<NewsItem, 'id' | 'created_at'>[] = []

  for (const ticker of tickers) {
    try {
      // Finnhub news
      const finnhubItems = await getCompanyNews(ticker, from, to)
      for (const item of finnhubItems.slice(0, 5)) {
        rows.push({
          headline: item.headline,
          summary: item.summary,
          tickers: [ticker],
          category: classifyCategory(item),
          source: item.source,
          url: item.url,
          published_at: new Date(item.datetime * 1000).toISOString(),
        })
      }
      await sleep(250)

      // Polygon news
      const polygonItems = await getTickerNews(ticker)
      for (const item of polygonItems.slice(0, 5)) {
        rows.push({
          headline: item.title,
          summary: item.description,
          tickers: item.tickers,
          category: classifyCategory(item),
          source: item.publisher.name,
          url: item.article_url,
          published_at: item.published_utc,
        })
      }
      await sleep(250)
    } catch (err) {
      console.error(`news-fetch failed for ${ticker}:`, err)
    }
  }

  if (!rows.length) return { inserted: 0 }

  // Upsert by URL (UNIQUE constraint handles dedup)
  const { error } = await supabase
    .from('news_items')
    .upsert(rows, { onConflict: 'url', ignoreDuplicates: true })

  if (error) throw new Error(`news upsert failed: ${error.message}`)

  return { inserted: rows.length }
}
```

- [ ] **Step 5: Write `app/api/cron/news-fetch/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { runNewsFetch } from '@/lib/cron/news-fetch'

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const result = await runNewsFetch()
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    console.error('news-fetch error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
```

- [ ] **Step 6: Commit**

```bash
git add lib/cron/price-sync.ts lib/cron/news-fetch.ts app/api/cron/
git commit -m "feat: price-sync and news-fetch cron jobs"
```

---

## Task 8: Cron — Sector Flow

**Files:**
- Create: `lib/cron/sector-flow.ts`, `app/api/cron/sector-flow/route.ts`

- [ ] **Step 1: Write `lib/cron/sector-flow.ts`**

```typescript
import { createServiceClient } from '@/lib/supabase'
import { getDailyBars, getGroupedDaily, sleep } from '@/lib/api/polygon'
import { calculateRSI, computeCrowdingScore, normalizeTo100, percentileRank } from '@/lib/utils/crowding'

const SECTOR_ETFS: { sector: string; ticker: string }[] = [
  { sector: 'Technology',        ticker: 'XLK' },
  { sector: 'Healthcare',        ticker: 'XLV' },
  { sector: 'Financials',        ticker: 'XLF' },
  { sector: 'Consumer Discretionary', ticker: 'XLY' },
  { sector: 'Consumer Staples',  ticker: 'XLP' },
  { sector: 'Energy',            ticker: 'XLE' },
  { sector: 'Industrials',       ticker: 'XLI' },
  { sector: 'Materials',         ticker: 'XLB' },
  { sector: 'Real Estate',       ticker: 'XLRE' },
  { sector: 'Utilities',         ticker: 'XLU' },
  { sector: 'Communication',     ticker: 'XLC' },
]

function toDateString(daysAgo: number): string {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString().split('T')[0]
}

export async function runSectorFlow(): Promise<{ sectors: number }> {
  const supabase = createServiceClient()
  const from = toDateString(300)  // ~252 trading days of history
  const to = toDateString(0)

  // Fetch SPY for relative strength baseline
  const spyBars = await getDailyBars('SPY', from, to)
  const spyCloses = spyBars.map(b => b.c)
  const spy30dReturn = spyCloses.length >= 30
    ? (spyCloses[spyCloses.length - 1] - spyCloses[spyCloses.length - 30]) / spyCloses[spyCloses.length - 30]
    : 0

  await sleep(200)

  const rows = []

  for (const { sector, ticker } of SECTOR_ETFS) {
    try {
      const bars = await getDailyBars(ticker, from, to)
      await sleep(200)  // Polygon free: 5 req/min

      if (bars.length < 20) continue

      const closes = bars.map(b => b.c)
      const volumes = bars.map(b => b.v)

      // RSI(14)
      const rsi = calculateRSI(closes, 14)

      // 30-day relative return vs SPY (normalized 0–100)
      const etf30dReturn = closes.length >= 30
        ? (closes[closes.length - 1] - closes[closes.length - 30]) / closes[closes.length - 30]
        : 0
      const relReturn = etf30dReturn - spy30dReturn
      // normalize relative return: typical range -20% to +20%
      const relStrength = normalizeTo100(relReturn, [-0.2, 0.2].concat(
        Array.from({ length: 10 }, (_, i) => -0.2 + i * 0.04)
      ))

      // 5-day volume flow proxy (above-average volume = more flow)
      const avgVol = volumes.slice(0, -5).reduce((a, b) => a + b, 0) / Math.max(volumes.length - 5, 1)
      const recentVol = volumes.slice(-5).reduce((a, b) => a + b, 0) / 5
      const flowNormalized = normalizeTo100(recentVol / avgVol, [0.5, 0.5, 1, 1.5, 2])

      const crowding_score = computeCrowdingScore(rsi, relStrength, flowNormalized)

      // Percentile vs last 252 days of scores stored in DB
      const { data: history } = await supabase
        .from('sector_data')
        .select('crowding_score')
        .eq('sector', sector)
        .order('snapshot_at', { ascending: false })
        .limit(252)

      const historicalScores = history?.map(r => r.crowding_score) ?? []
      const percentile = percentileRank(crowding_score, historicalScores)

      // Flow in USD billions: (close - prev_close) * volume / 1e9
      const lastBar = bars[bars.length - 1]
      const prevBar = bars[bars.length - 2]
      const flow_1d = prevBar
        ? ((lastBar.c - prevBar.c) / prevBar.c) * lastBar.v * lastBar.c / 1e9
        : 0

      rows.push({ sector, etf_ticker: ticker, crowding_score, percentile, flow_1d })

      // Also store ETF-level flow in market_snapshots so /api/flow can read it
      await supabase.from('market_snapshots').insert({
        type: 'etf_flow',
        key: ticker,
        value: {
          ticker,
          flow_1d,
          close: lastBar.c,
          prev_close: prevBar?.c ?? lastBar.c,
          volume: lastBar.v,
        },
      })
    } catch (err) {
      console.error(`sector-flow failed for ${ticker}:`, err)
    }
  }

  // Also fetch flow for SPY, QQQ, HYG, IEF, GLD (not in SECTOR_ETFS)
  const EXTRA_ETFS = ['SPY', 'QQQ', 'HYG', 'IEF', 'GLD']
  for (const etf of EXTRA_ETFS) {
    try {
      const bars = await getDailyBars(etf, toDateString(5), to)
      await sleep(200)
      if (bars.length >= 2) {
        const last = bars[bars.length - 1]
        const prev = bars[bars.length - 2]
        const flow_1d = ((last.c - prev.c) / prev.c) * last.v * last.c / 1e9
        await supabase.from('market_snapshots').insert({
          type: 'etf_flow', key: etf,
          value: { ticker: etf, flow_1d, close: last.c, prev_close: prev.c, volume: last.v },
        })
      }
    } catch (err) {
      console.error(`extra ETF flow failed for ${etf}:`, err)
    }
  }

  if (rows.length) {
    const { error } = await supabase.from('sector_data').insert(rows)
    if (error) throw new Error(`sector_data insert failed: ${error.message}`)
  }

  return { sectors: rows.length }
}
```

- [ ] **Step 2: Write `app/api/cron/sector-flow/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { runSectorFlow } from '@/lib/cron/sector-flow'

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const result = await runSectorFlow()
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    console.error('sector-flow error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/cron/sector-flow.ts app/api/cron/sector-flow/
git commit -m "feat: sector-flow cron with RSI crowding calculation"
```

---

## Task 9: Cron — Macro Fetch, Calendar Sync, Alert Check

**Files:**
- Create: `lib/cron/macro-fetch.ts`, `lib/cron/calendar-sync.ts`, `lib/cron/alert-check.ts`
- Create: their respective `app/api/cron/*/route.ts`

- [ ] **Step 1: Write `lib/cron/macro-fetch.ts`**

```typescript
import { createServiceClient } from '@/lib/supabase'
import { getLatestObservation, FRED_SERIES } from '@/lib/api/fred'

export async function runMacroFetch(): Promise<{ fetched: number }> {
  const supabase = createServiceClient()
  let fetched = 0

  for (const [name, seriesId] of Object.entries(FRED_SERIES)) {
    try {
      const obs = await getLatestObservation(seriesId)
      if (!obs) continue

      await supabase.from('market_snapshots').insert({
        type: 'macro',
        key: seriesId,
        value: { name, date: obs.date, value: obs.value },
      })
      fetched++
    } catch (err) {
      console.error(`macro-fetch failed for ${seriesId}:`, err)
    }
  }

  return { fetched }
}
```

- [ ] **Step 2: Write `lib/cron/calendar-sync.ts`**

```typescript
import { createServiceClient } from '@/lib/supabase'
import { getEarningsCalendar } from '@/lib/api/finnhub'

function toDateString(daysFromNow: number): string {
  const d = new Date()
  d.setDate(d.getDate() + daysFromNow)
  return d.toISOString().split('T')[0]
}

export async function runCalendarSync(): Promise<{ synced: number }> {
  const supabase = createServiceClient()

  const { data: holdings } = await supabase.from('holdings').select('ticker')
  const tickers = new Set(holdings?.map(h => h.ticker) ?? [])
  if (!tickers.size) return { synced: 0 }

  const from = toDateString(0)
  const to = toDateString(60)  // next 60 days

  const events = await getEarningsCalendar(from, to)
  const relevant = events.filter(e => tickers.has(e.symbol))

  let synced = 0
  for (const event of relevant) {
    const { error } = await supabase.from('events_calendar').upsert({
      type: 'earnings',
      ticker: event.symbol,
      title: `${event.symbol} Earnings${event.epsEstimate != null ? ` · EPS Est. $${event.epsEstimate}` : ''}`,
      event_date: event.date,
      notified: false,
    }, { onConflict: 'ticker,event_date', ignoreDuplicates: true })

    if (!error) synced++
  }

  return { synced }
}
```

- [ ] **Step 3: Write `lib/cron/alert-check.ts`**

```typescript
import { createServiceClient } from '@/lib/supabase'
import { sendTelegramMessage } from '@/lib/telegram'
import type { Holding, SectorData } from '@/types'

const COOLDOWN_MS = 4 * 60 * 60 * 1000  // 4 hours

function isCooledDown(lastFiredAt: string | null): boolean {
  if (!lastFiredAt) return true
  return Date.now() - new Date(lastFiredAt).getTime() > COOLDOWN_MS
}

async function fireAlert(supabase: ReturnType<typeof createServiceClient>, alertId: string, message: string) {
  await sendTelegramMessage(message)
  await supabase.from('alerts').update({ last_fired_at: new Date().toISOString() }).eq('id', alertId)
}

export async function runAlertCheck(): Promise<{ fired: number }> {
  const supabase = createServiceClient()
  let fired = 0

  const { data: alerts } = await supabase.from('alerts').select('*').eq('enabled', true)
  if (!alerts?.length) return { fired: 0 }

  const { data: holdings } = await supabase
    .from('holdings')
    .select('ticker, current_price, cost_basis, shares')

  // 1. Price drop alert
  const priceDropAlert = alerts.find(a => a.type === 'price_drop')
  if (priceDropAlert && isCooledDown(priceDropAlert.last_fired_at)) {
    const threshold = (priceDropAlert.condition as { threshold: number }).threshold ?? -0.03

    for (const holding of holdings ?? []) {
      if (!holding.current_price) continue
      const dayChangePct = (holding.current_price - holding.cost_basis) / holding.cost_basis
      if (dayChangePct <= threshold) {
        const pct = (dayChangePct * 100).toFixed(1)
        await fireAlert(supabase, priceDropAlert.id,
          `⚠️ ${holding.ticker} ${pct}% · 現價 $${holding.current_price.toFixed(2)}`
        )
        fired++
      }
    }
  }

  // 2. Earnings eve alert
  const earningsAlert = alerts.find(a => a.type === 'earnings_eve')
  if (earningsAlert && isCooledDown(earningsAlert.last_fired_at)) {
    const hoursWindow = (earningsAlert.condition as { hours_before: number }).hours_before ?? 24
    const windowEnd = new Date(Date.now() + hoursWindow * 3600 * 1000)
    const today = new Date().toISOString().split('T')[0]
    const windowDate = windowEnd.toISOString().split('T')[0]

    const { data: events } = await supabase
      .from('events_calendar')
      .select('*')
      .eq('type', 'earnings')
      .eq('notified', false)
      .gte('event_date', today)
      .lte('event_date', windowDate)

    for (const event of events ?? []) {
      await fireAlert(supabase, earningsAlert.id,
        `📊 ${event.title} · ${event.event_date}`
      )
      await supabase.from('events_calendar').update({ notified: true }).eq('id', event.id)
      fired++
    }
  }

  // 3. Sector crowding new high
  const sectorAlert = alerts.find(a => a.type === 'sector_high')
  if (sectorAlert && isCooledDown(sectorAlert.last_fired_at)) {
    const threshold = (sectorAlert.condition as { percentile_threshold: number }).percentile_threshold ?? 90

    const { data: sectors } = await supabase
      .from('sector_data')
      .select('*')
      .gte('percentile', threshold)
      .order('snapshot_at', { ascending: false })
      .limit(11)

    for (const sector of sectors ?? []) {
      await fireAlert(supabase, sectorAlert.id,
        `🌡 ${sector.sector} 板塊擁擠度 ${sector.percentile}分位 · 注意降低曝險`
      )
      fired++
    }
  }

  return { fired }
}
```

- [ ] **Step 4: Write the three cron route handlers**

`app/api/cron/macro-fetch/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { runMacroFetch } from '@/lib/cron/macro-fetch'

export async function GET(request: NextRequest) {
  if (request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    return NextResponse.json({ ok: true, ...(await runMacroFetch()) })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
```

`app/api/cron/calendar-sync/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { runCalendarSync } from '@/lib/cron/calendar-sync'

export async function GET(request: NextRequest) {
  if (request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    return NextResponse.json({ ok: true, ...(await runCalendarSync()) })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
```

`app/api/cron/alert-check/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { runAlertCheck } from '@/lib/cron/alert-check'

export async function GET(request: NextRequest) {
  if (request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    return NextResponse.json({ ok: true, ...(await runAlertCheck()) })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
```

- [ ] **Step 5: Commit**

```bash
git add lib/cron/ app/api/cron/
git commit -m "feat: macro-fetch, calendar-sync, alert-check cron jobs"
```

---

## Task 10: Telegram Bot

**Files:**
- Create: `lib/telegram.ts`, `app/api/telegram/webhook/route.ts`

- [ ] **Step 1: Create a Telegram bot**

In Telegram, message `@BotFather`:
1. `/newbot` → choose a name and username
2. Copy the token → paste into `.env.local` as `TELEGRAM_BOT_TOKEN`
3. Message your bot once, then run in browser to get your chat_id:
   `https://api.telegram.org/bot{TOKEN}/getUpdates`
   Copy `result[0].message.chat.id` → `TELEGRAM_CHAT_ID` in `.env.local`

- [ ] **Step 2: Write `lib/telegram.ts`**

```typescript
import ky from 'ky'
import { createServiceClient } from '@/lib/supabase'

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!
const CHAT_ID = process.env.TELEGRAM_CHAT_ID!
const BASE = `https://api.telegram.org/bot${BOT_TOKEN}`

export async function sendTelegramMessage(text: string): Promise<void> {
  await ky.post(`${BASE}/sendMessage`, {
    json: { chat_id: CHAT_ID, text, parse_mode: 'Markdown' },
    timeout: 10000,
  })
}

export async function handleTelegramCommand(command: string): Promise<string> {
  const supabase = createServiceClient()

  if (command === '/portfolio' || command.startsWith('/portfolio ')) {
    const { data: holdings } = await supabase
      .from('holdings')
      .select('ticker, shares, cost_basis, current_price')
      .order('ticker')

    if (!holdings?.length) return 'No holdings found. Import a CSV first.'

    const totalValue = holdings.reduce((sum, h) =>
      sum + (h.current_price ?? h.cost_basis) * h.shares, 0)
    const totalCost = holdings.reduce((sum, h) => sum + h.cost_basis * h.shares, 0)
    const totalPL = totalValue - totalCost
    const totalPLPct = totalCost > 0 ? (totalPL / totalCost * 100).toFixed(1) : '0'

    const lines = holdings.slice(0, 5).map(h => {
      const val = (h.current_price ?? h.cost_basis) * h.shares
      const pl = ((h.current_price ?? h.cost_basis) - h.cost_basis) / h.cost_basis * 100
      return `${h.ticker}: $${val.toFixed(0)} (${pl >= 0 ? '+' : ''}${pl.toFixed(1)}%)`
    })

    return `*持倉摘要*\n總值: $${totalValue.toFixed(0)}\n損益: ${totalPL >= 0 ? '+' : ''}$${totalPL.toFixed(0)} (${totalPLPct}%)\n\n${lines.join('\n')}`
  }

  if (command === '/news' || command.startsWith('/news ')) {
    const { data: news } = await supabase
      .from('news_items')
      .select('headline, source, published_at, url')
      .order('published_at', { ascending: false })
      .limit(5)

    if (!news?.length) return '目前沒有新聞。'

    return news.map(n =>
      `• *${n.headline}*\n  ${n.source} · [連結](${n.url})`
    ).join('\n\n')
  }

  if (command === '/alerts' || command.startsWith('/alerts ')) {
    const { data: alerts } = await supabase.from('alerts').select('type, enabled, last_fired_at')
    if (!alerts?.length) return '沒有設定的警報。'
    return alerts.map(a =>
      `${a.enabled ? '🟢' : '⚫'} ${a.type} ${a.last_fired_at ? `· 上次觸發 ${a.last_fired_at.split('T')[0]}` : ''}`
    ).join('\n')
  }

  return `可用指令：\n/portfolio — 持倉摘要\n/news — 最新新聞\n/alerts — 警報狀態`
}
```

- [ ] **Step 3: Write `app/api/telegram/webhook/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { handleTelegramCommand, sendTelegramMessage } from '@/lib/telegram'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const text: string = body?.message?.text ?? ''

    if (text.startsWith('/')) {
      const reply = await handleTelegramCommand(text.split(' ')[0])
      await sendTelegramMessage(reply)
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('telegram webhook error:', err)
    return NextResponse.json({ ok: true })  // Always 200 to Telegram
  }
}
```

- [ ] **Step 4: Register webhook (after deploying to Vercel)**

After deploying (Task 19), run once:

```bash
curl -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d "{\"url\": \"https://YOUR-APP.vercel.app/api/telegram/webhook\"}"
```

Expected response: `{"ok":true,"result":true,"description":"Webhook was set"}`

- [ ] **Step 5: Commit**

```bash
git add lib/telegram.ts app/api/telegram/
git commit -m "feat: Telegram bot with /portfolio /news /alerts commands"
```

---

## Task 11: Data API Routes

**Files:**
- Create: `app/api/holdings/route.ts`, `app/api/holdings/import/route.ts`
- Create: `app/api/news/route.ts`, `app/api/sectors/route.ts`, `app/api/flow/route.ts`

- [ ] **Step 1: Write `app/api/holdings/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'
import type { HoldingWithPL } from '@/types'

export async function GET() {
  const supabase = await createServerSupabaseClient()
  const { data, error } = await supabase
    .from('holdings')
    .select('*')
    .order('ticker')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const withPL: HoldingWithPL[] = (data ?? []).map(h => {
    const price = h.current_price ?? h.cost_basis
    const market_value = price * h.shares
    const gain_loss = (price - h.cost_basis) * h.shares
    const gain_loss_pct = (price - h.cost_basis) / h.cost_basis * 100
    return { ...h, market_value, gain_loss, gain_loss_pct }
  })

  return NextResponse.json(withPL)
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const body = await request.json()

  const { ticker, company_name, shares, cost_basis, sector } = body
  if (!ticker || !shares || !cost_basis) {
    return NextResponse.json({ error: 'ticker, shares, cost_basis required' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('holdings')
    .insert({ ticker: ticker.toUpperCase(), company_name, shares, cost_basis, sector })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}
```

- [ ] **Step 2: Write `app/api/holdings/import/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'
import { parseFirstradeCSV } from '@/lib/utils/csv'

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const text = await request.text()

  const parsed = parseFirstradeCSV(text)
  if (!parsed.length) {
    return NextResponse.json({ error: 'No valid holdings found in CSV' }, { status: 400 })
  }

  // Delete existing holdings and replace with import
  await supabase.from('holdings').delete().neq('id', '00000000-0000-0000-0000-000000000000')

  const { error } = await supabase.from('holdings').insert(parsed)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ imported: parsed.length })
}
```

- [ ] **Step 3: Write `app/api/news/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const { searchParams } = new URL(request.url)
  const category = searchParams.get('category')
  const ticker = searchParams.get('ticker')
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '20'), 50)

  let query = supabase
    .from('news_items')
    .select('*')
    .order('published_at', { ascending: false })
    .limit(limit)

  if (category && category !== 'all') query = query.eq('category', category)
  if (ticker) query = query.contains('tickers', [ticker.toUpperCase()])

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json(data ?? [])
}
```

- [ ] **Step 4: Write `app/api/sectors/route.ts`**

```typescript
import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'

export async function GET() {
  const supabase = await createServerSupabaseClient()

  // Latest snapshot per sector
  const { data, error } = await supabase
    .from('sector_data')
    .select('*')
    .order('snapshot_at', { ascending: false })
    .limit(11)  // one per sector

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}
```

- [ ] **Step 5: Write `app/api/flow/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'

const ETF_TICKERS = ['SPY', 'QQQ', 'XLK', 'HYG', 'IEF', 'GLD']

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient()

  const { data, error } = await supabase
    .from('market_snapshots')
    .select('*')
    .eq('type', 'etf_flow')
    .in('key', ETF_TICKERS)
    .order('fetched_at', { ascending: false })
    .limit(ETF_TICKERS.length)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}
```

- [ ] **Step 6: Commit**

```bash
git add app/api/
git commit -m "feat: data API routes for holdings, news, sectors, flow"
```

---

## Task 12: App Shell (Layout + Sidebar + Topbar)

**Files:**
- Create: `components/layout/sidebar.tsx`, `components/layout/topbar.tsx`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Write `components/layout/sidebar.tsx`**

```tsx
'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const NAV = [
  { href: '/',          icon: '⊞', label: '總覽' },
  { href: '/portfolio', icon: '💼', label: '持倉' },
  { href: '/news',      icon: '📰', label: '新聞' },
  { href: '/sectors',   icon: '🌡', label: '板塊' },
  { href: '/flow',      icon: '💸', label: '資金' },
]

export function Sidebar() {
  const path = usePathname()
  return (
    <aside className="flex flex-col items-center w-14 bg-[#0a0c10] border-r border-[#1e2530] py-4 gap-2 shrink-0">
      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center text-white font-bold text-sm mb-4">
        艙
      </div>
      {NAV.map(({ href, icon, label }) => (
        <Link
          key={href}
          href={href}
          title={label}
          className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg transition-colors
            ${path === href
              ? 'bg-[#1e2530] text-blue-400'
              : 'text-slate-600 hover:bg-[#1a1f2a] hover:text-slate-400'
            }`}
        >
          {icon}
        </Link>
      ))}
      <div className="flex-1" />
      <Link href="/settings" title="設定"
        className="w-9 h-9 rounded-lg flex items-center justify-center text-lg text-slate-600 hover:text-slate-400">
        ⚙
      </Link>
    </aside>
  )
}
```

- [ ] **Step 2: Write `components/layout/topbar.tsx`**

```tsx
import { createServerSupabaseClient } from '@/lib/supabase'

export async function Topbar() {
  const supabase = await createServerSupabaseClient()

  // Next FOMC date from calendar
  const { data: fomc } = await supabase
    .from('events_calendar')
    .select('event_date')
    .eq('type', 'fed')
    .gte('event_date', new Date().toISOString().split('T')[0])
    .order('event_date')
    .limit(1)
    .single()

  const daysToFomc = fomc
    ? Math.ceil((new Date(fomc.event_date).getTime() - Date.now()) / 86400000)
    : null

  return (
    <header className="flex items-center gap-3 px-5 py-2.5 bg-[#0d0f14] border-b border-[#1e2530] shrink-0">
      <span className="text-sm font-semibold text-slate-100 flex-1">投資監控座艙</span>
      <span className="flex items-center gap-1.5 bg-[#1e2530] rounded-full px-3 py-1 text-[11px] text-slate-400">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        即時更新
      </span>
      {daysToFomc != null && (
        <span className="bg-amber-950 text-amber-400 rounded-full px-3 py-1 text-[11px]">
          ⚠ FOMC {daysToFomc}天後
        </span>
      )}
    </header>
  )
}
```

- [ ] **Step 3: Update `app/layout.tsx`**

```tsx
import type { Metadata } from 'next'
import './globals.css'
import { Sidebar } from '@/components/layout/sidebar'
import { Topbar } from '@/components/layout/topbar'

export const metadata: Metadata = {
  title: '投資監控座艙',
  description: 'Personal investment cockpit',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-TW" className="dark">
      <body className="flex h-screen overflow-hidden bg-[#0d0f14]">
        <Sidebar />
        <div className="flex flex-col flex-1 overflow-hidden">
          <Topbar />
          <main className="flex-1 overflow-y-auto p-4">
            {children}
          </main>
        </div>
      </body>
    </html>
  )
}
```

- [ ] **Step 4: Verify layout renders**

```bash
npm run dev
```

Open http://localhost:3000 — should see sidebar with icons on the left, topbar across the top.

- [ ] **Step 5: Commit**

```bash
git add components/layout/ app/layout.tsx
git commit -m "feat: app shell with sidebar and topbar"
```

---

## Task 13: Portfolio Components & Page

**Files:**
- Create: `components/portfolio/holdings-table.tsx`, `components/portfolio/csv-import.tsx`
- Create: `app/portfolio/page.tsx`

- [ ] **Step 1: Write `components/portfolio/holdings-table.tsx`**

```tsx
'use client'
import { useState, useEffect } from 'react'
import type { HoldingWithPL } from '@/types'

export function HoldingsTable() {
  const [holdings, setHoldings] = useState<HoldingWithPL[]>([])

  useEffect(() => {
    fetch('/api/holdings').then(r => r.json()).then(setHoldings)
  }, [])

  const totalValue = holdings.reduce((s, h) => s + h.market_value, 0)
  const totalPL = holdings.reduce((s, h) => s + h.gain_loss, 0)

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <div className="bg-[#131720] rounded-lg p-4 border border-[#1e2530]">
          <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">總市值</div>
          <div className="text-2xl font-light text-slate-100">${totalValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}</div>
        </div>
        <div className="bg-[#131720] rounded-lg p-4 border border-[#1e2530]">
          <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">總損益</div>
          <div className={`text-2xl font-light ${totalPL >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {totalPL >= 0 ? '+' : ''}${totalPL.toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </div>
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[#1e2530] text-[10px] uppercase tracking-widest text-slate-500">
            <th className="text-left py-2 pr-4">代號</th>
            <th className="text-left py-2 pr-4">名稱</th>
            <th className="text-right py-2 pr-4">股數</th>
            <th className="text-right py-2 pr-4">成本</th>
            <th className="text-right py-2 pr-4">現價</th>
            <th className="text-right py-2 pr-4">市值</th>
            <th className="text-right py-2">損益</th>
          </tr>
        </thead>
        <tbody>
          {holdings.map(h => (
            <tr key={h.id} className="border-b border-[#1a2030] hover:bg-[#131720]">
              <td className="py-2.5 pr-4 font-semibold text-slate-100">{h.ticker}</td>
              <td className="py-2.5 pr-4 text-slate-400 text-xs">{h.company_name ?? '—'}</td>
              <td className="py-2.5 pr-4 text-right text-slate-300">{h.shares}</td>
              <td className="py-2.5 pr-4 text-right text-slate-400">${h.cost_basis.toFixed(2)}</td>
              <td className="py-2.5 pr-4 text-right text-slate-300">${(h.current_price ?? 0).toFixed(2)}</td>
              <td className="py-2.5 pr-4 text-right text-slate-300">${h.market_value.toFixed(0)}</td>
              <td className={`py-2.5 text-right ${h.gain_loss >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {h.gain_loss >= 0 ? '+' : ''}{h.gain_loss_pct.toFixed(1)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

- [ ] **Step 2: Write `components/portfolio/csv-import.tsx`**

```tsx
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
```

- [ ] **Step 3: Write `app/portfolio/page.tsx`**

```tsx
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
```

- [ ] **Step 4: Verify page loads**

```bash
npm run dev
```

Navigate to http://localhost:3000/portfolio — should show upload area and (empty) table.

- [ ] **Step 5: Commit**

```bash
git add components/portfolio/ app/portfolio/
git commit -m "feat: portfolio page with holdings table and CSV import"
```

---

## Task 14: News Wall & Page

**Files:**
- Create: `components/news/news-wall.tsx`, `app/news/page.tsx`

- [ ] **Step 1: Write `components/news/news-wall.tsx`**

```tsx
'use client'
import { useState, useEffect } from 'react'
import type { NewsItem } from '@/types'

const CATEGORIES = ['all', 'earnings', 'macro', 'fed', 'holding'] as const
const CATEGORY_LABELS: Record<string, string> = {
  all: '全部', earnings: '財報', macro: '總經', fed: 'FED', holding: '持倉'
}
const CATEGORY_COLORS: Record<string, string> = {
  earnings: 'bg-emerald-950 text-emerald-400',
  macro: 'bg-yellow-950 text-yellow-400',
  fed: 'bg-violet-950 text-violet-400',
  holding: 'bg-blue-950 text-blue-400',
}

export function NewsWall() {
  const [category, setCategory] = useState<string>('all')
  const [items, setItems] = useState<NewsItem[]>([])

  useEffect(() => {
    const params = category !== 'all' ? `?category=${category}` : ''
    fetch(`/api/news${params}&limit=30`).then(r => r.json()).then(setItems)
  }, [category])

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {CATEGORIES.map(cat => (
          <button key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1 rounded-full text-xs transition-colors ${
              category === cat
                ? 'bg-blue-600 text-white'
                : 'bg-[#1e2530] text-slate-400 hover:text-slate-200'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div className="space-y-0 divide-y divide-[#1e2530]">
        {items.map(item => (
          <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer"
            className="block py-3 hover:bg-[#131720] px-2 -mx-2 rounded transition-colors">
            <div className="flex items-start gap-2 mb-1">
              <span className={`text-[8px] px-1.5 py-0.5 rounded font-medium uppercase tracking-wide ${CATEGORY_COLORS[item.category] ?? ''}`}>
                {CATEGORY_LABELS[item.category]}
              </span>
              {item.tickers.slice(0, 3).map(t => (
                <span key={t} className="text-[8px] px-1.5 py-0.5 rounded bg-[#1e2530] text-slate-400">{t}</span>
              ))}
            </div>
            <div className="text-sm text-slate-200 leading-snug">{item.headline}</div>
            <div className="text-[10px] text-slate-500 mt-1">
              {item.source} · {new Date(item.published_at).toLocaleString('zh-TW', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </div>
          </a>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Write `app/news/page.tsx`**

```tsx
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
```

- [ ] **Step 3: Commit**

```bash
git add components/news/ app/news/
git commit -m "feat: news wall with category filter"
```

---

## Task 15: Sector Heatmap & Page

**Files:**
- Create: `components/sectors/crowding-heatmap.tsx`, `app/sectors/page.tsx`

- [ ] **Step 1: Write `components/sectors/crowding-heatmap.tsx`**

```tsx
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
```

- [ ] **Step 2: Write `app/sectors/page.tsx`**

```tsx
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
```

- [ ] **Step 3: Commit**

```bash
git add components/sectors/ app/sectors/
git commit -m "feat: sector crowding heatmap"
```

---

## Task 16: Money Flow Chart & Page

**Files:**
- Create: `components/flow/flow-chart.tsx`, `app/flow/page.tsx`

- [ ] **Step 1: Write `components/flow/flow-chart.tsx`**

```tsx
'use client'
import { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import type { MarketSnapshot, EtfFlowValue } from '@/types'

export function FlowChart() {
  const [snapshots, setSnapshots] = useState<MarketSnapshot[]>([])

  useEffect(() => {
    fetch('/api/flow').then(r => r.json()).then(setSnapshots)
  }, [])

  const data = snapshots.map(s => ({
    ticker: s.key,
    flow: (s.value as EtfFlowValue).flow_1d ?? 0,
  })).sort((a, b) => b.flow - a.flow)

  if (!data.length) {
    return <div className="text-slate-500 text-sm">尚無資料。觸發 sector-flow cron 後會顯示。</div>
  }

  return (
    <div>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
          <XAxis dataKey="ticker" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false}
            tickFormatter={v => `${v > 0 ? '+' : ''}${v.toFixed(1)}B`} />
          <Tooltip
            contentStyle={{ background: '#131720', border: '1px solid #1e2530', borderRadius: 6 }}
            labelStyle={{ color: '#f1f5f9' }}
            formatter={(v: number) => [`${v >= 0 ? '+' : ''}$${v.toFixed(2)}B`, '資金流向']}
          />
          <Bar dataKey="flow" radius={[3, 3, 0, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.flow >= 0 ? '#34d399' : '#f87171'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {data.map(d => (
          <div key={d.ticker} className="bg-[#131720] rounded p-2 border border-[#1e2530]">
            <div className="text-xs font-semibold text-slate-200">{d.ticker}</div>
            <div className={`text-xs mt-0.5 ${d.flow >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {d.flow >= 0 ? '流入 +' : '流出 '}${Math.abs(d.flow).toFixed(2)}B
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Write `app/flow/page.tsx`**

```tsx
import { FlowChart } from '@/components/flow/flow-chart'

export default function FlowPage() {
  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="text-lg font-light text-slate-100 mb-1">ETF 資金流向</h1>
        <p className="text-[11px] uppercase tracking-widest text-slate-500">Money Flow · 單位：十億美元</p>
      </div>
      <FlowChart />
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add components/flow/ app/flow/
git commit -m "feat: ETF money flow bar chart"
```

---

## Task 17: Dashboard — Main Page

**Files:**
- Modify: `app/page.tsx`
- Create: `components/dashboard/portfolio-card.tsx`, `components/dashboard/sector-heatmap-mini.tsx`, `components/dashboard/news-feed-mini.tsx`, `components/dashboard/money-flow-mini.tsx`

- [ ] **Step 1: Write `components/dashboard/portfolio-card.tsx`**

```tsx
import { createServerSupabaseClient } from '@/lib/supabase'
import type { HoldingWithPL } from '@/types'

export async function PortfolioCard() {
  const supabase = await createServerSupabaseClient()
  const { data: holdings } = await supabase.from('holdings').select('*').order('ticker')

  const withPL: HoldingWithPL[] = (holdings ?? []).map(h => {
    const price = h.current_price ?? h.cost_basis
    return {
      ...h,
      market_value: price * h.shares,
      gain_loss: (price - h.cost_basis) * h.shares,
      gain_loss_pct: (price - h.cost_basis) / h.cost_basis * 100,
    }
  })

  const totalValue = withPL.reduce((s, h) => s + h.market_value, 0)
  const totalPL = withPL.reduce((s, h) => s + h.gain_loss, 0)
  const totalPLPct = withPL.reduce((s, h) => s + h.market_value, 0) > 0
    ? totalPL / totalValue * 100 : 0

  // Sector distribution
  const bySector = withPL.reduce<Record<string, number>>((acc, h) => {
    const s = h.sector ?? 'Other'
    acc[s] = (acc[s] ?? 0) + h.market_value
    return acc
  }, {})

  const SECTOR_COLORS: Record<string, string> = {
    'Technology': '#3b82f6', 'Healthcare': '#10b981', 'Financials': '#8b5cf6',
    'Consumer Discretionary': '#f59e0b', 'Energy': '#ef4444', 'Other': '#06b6d4',
  }
  const maxVal = Math.max(...Object.values(bySector), 1)

  return (
    <div className="bg-[#131720] rounded-xl border border-[#1e2530] p-4">
      <div className="text-[9px] uppercase tracking-widest text-slate-500 mb-3">持倉總覽</div>
      <div className="text-3xl font-light text-slate-100 tabular-nums">
        ${totalValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}
      </div>
      <div className={`text-sm mt-1 ${totalPL >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
        {totalPL >= 0 ? '▲' : '▼'} ${Math.abs(totalPL).toFixed(0)} ({totalPLPct >= 0 ? '+' : ''}{totalPLPct.toFixed(2)}%)
      </div>

      {/* Sector bar chart */}
      <div className="flex gap-1 items-end mt-4 h-12">
        {Object.entries(bySector).map(([sector, val]) => (
          <div key={sector} title={`${sector}: $${val.toFixed(0)}`}
            className="rounded-sm flex-1"
            style={{ height: `${(val / maxVal) * 100}%`, background: SECTOR_COLORS[sector] ?? '#64748b' }}
          />
        ))}
      </div>

      {/* Holdings list */}
      <div className="mt-4 space-y-1.5">
        {withPL.slice(0, 5).map(h => (
          <div key={h.id} className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-200 w-12">{h.ticker}</span>
            <div className="flex-1 h-1 bg-[#1e2530] rounded">
              <div className="h-1 rounded" style={{
                width: `${Math.min((h.market_value / totalValue) * 100, 100)}%`,
                background: SECTOR_COLORS[h.sector ?? 'Other'] ?? '#64748b'
              }} />
            </div>
            <span className="text-xs text-slate-400 w-16 text-right">${h.market_value.toFixed(0)}</span>
            <span className={`text-xs w-14 text-right ${h.gain_loss_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {h.gain_loss_pct >= 0 ? '+' : ''}{h.gain_loss_pct.toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Write `components/dashboard/news-feed-mini.tsx`**

```tsx
import { createServerSupabaseClient } from '@/lib/supabase'

const COLORS: Record<string, string> = {
  earnings: 'bg-emerald-950 text-emerald-400',
  macro: 'bg-yellow-950 text-yellow-400',
  fed: 'bg-violet-950 text-violet-400',
  holding: 'bg-blue-950 text-blue-400',
}
const LABELS: Record<string, string> = {
  earnings: '財報', macro: '總經', fed: 'FED', holding: '持倉'
}

export async function NewsFeedMini() {
  const supabase = await createServerSupabaseClient()
  const { data: news } = await supabase
    .from('news_items')
    .select('*')
    .order('published_at', { ascending: false })
    .limit(8)

  return (
    <div className="bg-[#131720] rounded-xl border border-[#1e2530] p-4 row-span-2 overflow-y-auto">
      <div className="text-[9px] uppercase tracking-widest text-slate-500 mb-3">持倉相關新聞</div>
      <div className="space-y-0 divide-y divide-[#1e2530]">
        {(news ?? []).map(item => (
          <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer"
            className="block py-3 hover:opacity-80 transition-opacity">
            <span className={`text-[8px] px-1.5 py-0.5 rounded font-medium uppercase ${COLORS[item.category]}`}>
              {LABELS[item.category]}
            </span>
            <p className="text-xs text-slate-200 mt-1 leading-snug">{item.headline}</p>
            <p className="text-[10px] text-slate-500 mt-0.5">{item.source}</p>
          </a>
        ))}
        {!news?.length && <p className="text-xs text-slate-500 py-4">尚無新聞</p>}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Write `components/dashboard/sector-heatmap-mini.tsx`**

```tsx
import { createServerSupabaseClient } from '@/lib/supabase'

function color(p: number) {
  if (p >= 80) return 'bg-red-950 text-red-400'
  if (p >= 60) return 'bg-orange-950 text-orange-400'
  if (p >= 40) return 'bg-yellow-950 text-yellow-400'
  if (p >= 20) return 'bg-blue-950 text-blue-400'
  return 'bg-cyan-950 text-cyan-400'
}
function label(p: number) {
  if (p >= 80) return '極高'
  if (p >= 60) return '偏高'
  if (p >= 40) return '中'
  if (p >= 20) return '偏低'
  return '極低'
}

export async function SectorHeatmapMini() {
  const supabase = await createServerSupabaseClient()
  const { data: sectors } = await supabase
    .from('sector_data')
    .select('*')
    .order('snapshot_at', { ascending: false })
    .limit(11)

  return (
    <div className="bg-[#131720] rounded-xl border border-[#1e2530] p-4">
      <div className="text-[9px] uppercase tracking-widest text-slate-500 mb-3">板塊擁擠度</div>
      <div className="grid grid-cols-2 gap-1.5">
        {(sectors ?? []).map(s => (
          <div key={s.id} className={`rounded-md p-2 ${color(s.percentile)}`}>
            <div className="text-[9px] opacity-70 truncate">{s.sector}</div>
            <div className="text-xs font-medium">{label(s.percentile)}</div>
            <div className="text-[9px] opacity-60">{s.percentile}分位</div>
          </div>
        ))}
        {!sectors?.length && <p className="col-span-2 text-xs text-slate-500">尚無資料</p>}
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Write `components/dashboard/money-flow-mini.tsx`**

```tsx
import { createServerSupabaseClient } from '@/lib/supabase'
import type { EtfFlowValue } from '@/types'

export async function MoneyFlowMini() {
  const supabase = await createServerSupabaseClient()
  const { data: snapshots } = await supabase
    .from('market_snapshots')
    .select('*')
    .eq('type', 'etf_flow')
    .order('fetched_at', { ascending: false })
    .limit(6)

  const flows = (snapshots ?? []).map(s => ({
    ticker: s.key,
    flow: (s.value as EtfFlowValue).flow_1d ?? 0,
  }))

  const maxAbs = Math.max(...flows.map(f => Math.abs(f.flow)), 1)

  return (
    <div className="bg-[#131720] rounded-xl border border-[#1e2530] p-4 col-span-2 row-start-2">
      <div className="text-[9px] uppercase tracking-widest text-slate-500 mb-3">ETF 資金流向</div>
      <div className="grid grid-cols-3 gap-3">
        {flows.map(f => (
          <div key={f.ticker} className="bg-[#0d0f14] rounded-lg p-2">
            <div className="text-xs font-semibold text-slate-200 mb-1.5">{f.ticker}</div>
            <div className="h-1.5 bg-[#1e2530] rounded overflow-hidden">
              <div className="h-1.5 rounded transition-all"
                style={{
                  width: `${(Math.abs(f.flow) / maxAbs) * 100}%`,
                  background: f.flow >= 0 ? '#34d399' : '#f87171',
                }}
              />
            </div>
            <div className={`text-[10px] mt-1 ${f.flow >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {f.flow >= 0 ? '流入 +' : '流出 '}${Math.abs(f.flow).toFixed(2)}B
            </div>
          </div>
        ))}
        {!flows.length && <p className="col-span-3 text-xs text-slate-500">尚無資料</p>}
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Write `app/page.tsx`**

```tsx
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
      <NewsFeedMini />  {/* row-span-2 */}

      {/* Row 2 */}
      <MoneyFlowMini />  {/* col-span-2 */}
    </div>
  )
}
```

- [ ] **Step 6: Verify dashboard renders**

```bash
npm run dev
```

Open http://localhost:3000 — should see the 4-panel dashboard. With no data yet, cards show placeholder states.

- [ ] **Step 7: Commit**

```bash
git add components/dashboard/ app/page.tsx
git commit -m "feat: main dashboard page with all mini widgets"
```

---

## Task 18: Vercel Deploy + Webhook Registration

**Files:**
- No new files — deploy existing code

- [ ] **Step 1: Push to GitHub**

```bash
git remote add origin https://github.com/gkgff22/investment-cockpit.git
git push -u origin main
```

- [ ] **Step 2: Import project in Vercel**

Go to https://vercel.com → Add New Project → Import `gkgff22/investment-cockpit` → Next.js detected automatically → Deploy.

- [ ] **Step 3: Add environment variables in Vercel**

In Vercel project Settings → Environment Variables, add all keys from `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `FINNHUB_API_KEY`
- `POLYGON_API_KEY`
- `FRED_API_KEY`
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`

`CRON_SECRET` is automatically set by Vercel — do not add it manually.

Redeploy after adding variables.

- [ ] **Step 4: Register Telegram webhook**

```bash
export TELEGRAM_BOT_TOKEN="your-token-here"
export APP_URL="https://your-app.vercel.app"

curl -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d "{\"url\": \"${APP_URL}/api/telegram/webhook\"}"
```

Expected: `{"ok":true,"result":true,"description":"Webhook was set"}`

- [ ] **Step 5: Smoke test — trigger crons manually**

```bash
# Get your CRON_SECRET from Vercel dashboard → Settings → Environment Variables
export APP_URL="https://your-app.vercel.app"
export CRON_SECRET="your-cron-secret"

# Trigger price sync (requires at least one holding in DB first)
curl -H "Authorization: Bearer ${CRON_SECRET}" "${APP_URL}/api/cron/price-sync"
# Expected: {"ok":true,"updated":0}  (0 because no holdings yet)

# Trigger sector flow
curl -H "Authorization: Bearer ${CRON_SECRET}" "${APP_URL}/api/cron/sector-flow"
# Expected: {"ok":true,"sectors":11}
```

- [ ] **Step 6: Import a real Firstrade CSV**

In the deployed app, go to `/portfolio` → drag-drop a real Firstrade CSV export.
Expected: `✓ 匯入 N 筆持倉`

Then re-trigger price-sync:
```bash
curl -H "Authorization: Bearer ${CRON_SECRET}" "${APP_URL}/api/cron/price-sync"
# Expected: {"ok":true,"updated":N}
```

Refresh dashboard — portfolio card should show real values.

- [ ] **Step 7: Test Telegram bot**

In Telegram, send your bot: `/portfolio`
Expected reply: your actual portfolio summary.

Send: `/news`
Expected reply: last 5 news items.

- [ ] **Step 8: Final verification**

Open the app on mobile (375px viewport) and desktop (1440px):
- Sidebar should remain accessible on mobile (may scroll)
- Dashboard grid should not overflow
- All 5 nav pages should load without errors

- [ ] **Step 9: Final commit**

```bash
git add .
git commit -m "chore: deployment verified, Telegram webhook registered"
git push
```

---

## Verification Checklist

- [ ] CSV import: upload Firstrade export, holdings appear with correct ticker/shares/cost_basis
- [ ] Price sync: trigger cron, `current_price` updates in dashboard within seconds
- [ ] News fetch: trigger cron, news cards appear filtered to held tickers
- [ ] Sector heatmap: trigger sector-flow cron, heatmap shows color-coded cells
- [ ] Money flow: sector-flow also populates ETF flow bars
- [ ] Alert check: temporarily set a holding cost_basis above current_price to trigger price_drop alert, Telegram message arrives
- [ ] `/portfolio` command: Telegram bot replies with real portfolio summary
- [ ] `/news` command: Telegram bot replies with last 5 news items
- [ ] `/alerts` command: Telegram bot lists alert statuses
- [ ] Dashboard loads under 3s on desktop
- [ ] No console errors on any page
