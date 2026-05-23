# Investment Cockpit — Design Spec

**Date:** 2026-05-24  
**Status:** Approved  
**Scope:** MVP v1

---

## Context

Personal investment monitoring dashboard for tracking a Firstrade portfolio. The goal is a single "command center" that surfaces portfolio P&L, relevant news, sector crowding, and ETF capital flows — plus Telegram push alerts for key events — so investment decisions are informed by consolidated, real-time data rather than scattered across multiple tabs and apps.

Firstrade has no official API. Market data comes from free/freemium APIs. This is a personal-use tool hosted on Vercel with no multi-user requirements.

---

## Decisions Log

| Decision | Choice | Rationale |
|---|---|---|
| Visual style | Dark "command center" | High information density, terminal aesthetic |
| Firstrade data | Hybrid: manual input + CSV import | Safe, legal, practical — market prices from API |
| Market data API | Finnhub (free) + FRED (free) + Polygon.io (free tier) | Freemium stack; upgrade Polygon if realtime needed |
| News source | Finnhub + Polygon.io news endpoints | Native ticker filtering; no scraping needed |
| Architecture | Vercel + Supabase | Fully managed, zero ops, free tiers sufficient |
| MVP modules | Portfolio, News, Sector Heatmap, Money Flow, Telegram | Core value; AI/macro/river chart deferred to v2 |

---

## MVP Scope

### Included (v1)
1. **Portfolio Overview** — holdings list, P&L, sector distribution bar chart, CSV import + manual entry
2. **News Feed** — ticker-filtered news from Finnhub/Polygon, categorized (earnings / macro / FED / holding)
3. **Sector Crowding Heatmap** — crowding score + percentile per sector, color-coded red→green
4. **ETF Money Flow** — daily inflow/outflow for SPY, QQQ, XLK, HYG, IEF, GLD; sankey placeholder
5. **Telegram Bot** — push alerts + `/portfolio` `/news` slash commands

### Deferred (v2)
- Macro indicator dashboard (FRED river chart, yield curve)
- AI decision recommendations (Claude API)
- Financial indicator stream graph
- FED calendar dedicated page
- Sector rotation sankey diagram (fully rendered)

---

## Architecture

```
External APIs          Backend (Vercel + Supabase)        Frontend (Next.js)
─────────────          ──────────────────────────         ──────────────────
Finnhub           →    Vercel Cron Jobs                →  Dashboard /
FRED API          →    Next.js API Routes              →  Portfolio /portfolio
Polygon.io        →    Supabase Postgres               →  News /news
Fear&Greed Index  →    Alert Engine                    →  Sectors /sectors
Firstrade CSV     →    Telegram Webhook endpoint       →  Flow /flow
Telegram          ↔    Bot sendMessage                 ↔  Telegram
```

### Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Hosting | Vercel (Hobby $20/mo for hourly crons) |
| Database | Supabase (Postgres, free tier) |
| Styling | Tailwind CSS + shadcn/ui |
| Charts | Recharts |
| HTTP client | ky |
| Telegram | node-telegram-bot-api (webhook mode) |
| CSV parsing | papaparse |
| Language | TypeScript |

---

## Data Model (Supabase)

### `holdings`
```sql
id            uuid PRIMARY KEY DEFAULT gen_random_uuid()
ticker        text NOT NULL
company_name  text
shares        numeric NOT NULL
cost_basis    numeric NOT NULL        -- per share
current_price numeric                 -- updated by cron
sector        text
updated_at    timestamptz DEFAULT now()
```

### `news_items`
```sql
id            uuid PRIMARY KEY DEFAULT gen_random_uuid()
headline      text NOT NULL
summary       text
tickers       text[]                  -- e.g. ['AAPL', 'MSFT']
category      text                    -- 'earnings' | 'macro' | 'fed' | 'holding'
source        text
url           text
published_at  timestamptz NOT NULL
created_at    timestamptz DEFAULT now()
UNIQUE(url)                           -- dedup by URL
```

### `market_snapshots`
```sql
id            uuid PRIMARY KEY DEFAULT gen_random_uuid()
type          text NOT NULL           -- 'etf_flow' | 'fear_greed' | 'macro'
key           text NOT NULL           -- e.g. 'SPY', 'CPI'
value         jsonb NOT NULL
fetched_at    timestamptz DEFAULT now()
```

### `sector_data`
```sql
id             uuid PRIMARY KEY DEFAULT gen_random_uuid()
sector         text NOT NULL          -- 'Technology' | 'Healthcare' etc.
etf_ticker     text                   -- 'XLK', 'XLV' etc.
crowding_score numeric               -- 0–100
percentile     numeric               -- historical percentile
flow_1d        numeric               -- net flow USD billions
snapshot_at    timestamptz DEFAULT now()
```

### `alerts`
```sql
id             uuid PRIMARY KEY DEFAULT gen_random_uuid()
type           text NOT NULL          -- 'price_drop' | 'earnings_eve' | 'fed_eve' | 'sector_high'
ticker         text                   -- null for market-wide alerts
condition      jsonb                  -- e.g. {"threshold": -0.03}
enabled        boolean DEFAULT true
last_fired_at  timestamptz
```

### `events_calendar`
```sql
id             uuid PRIMARY KEY DEFAULT gen_random_uuid()
type           text NOT NULL          -- 'earnings' | 'fed' | 'macro'
ticker         text
title          text NOT NULL
event_date     date NOT NULL
notified       boolean DEFAULT false
```

---

## Background Jobs (Vercel Cron)

| Job | Schedule | What it does | API |
|---|---|---|---|
| `price-sync` | `0 * * * *` (hourly) | Update `holdings.current_price` for all tickers | Finnhub quote |
| `news-fetch` | `0 * * * *` (hourly) | Fetch news per holding ticker, upsert by URL | Finnhub + Polygon news |
| `sector-flow` | `0 */6 * * *` (6h) | ETF flow data → `market_snapshots`; sector crowding → `sector_data` | Polygon.io aggregates |
| `macro-fetch` | `0 9 * * *` (daily 9am) | FRED series (FEDFUNDS, CPIAUCSL, UNRATE, GDP) → `market_snapshots` | FRED API |
| `alert-check` | `0 * * * *` (hourly) | Evaluate all enabled alerts, fire Telegram if triggered | Supabase DB |
| `calendar-sync` | `0 9 * * 1` (weekly Mon) | Sync earnings dates from Finnhub for held tickers | Finnhub calendar |

All cron jobs are Next.js Route Handlers at `/api/cron/[job-name]`, protected by `CRON_SECRET` header that Vercel injects automatically.

---

## API Routes

```
GET  /api/holdings          — list all holdings with current P&L
POST /api/holdings          — add holding manually
POST /api/holdings/import   — parse + import Firstrade CSV
GET  /api/news              — paginated news, filterable by ticker/category
GET  /api/sectors           — latest sector_data rows
GET  /api/flow              — latest ETF flow snapshots
POST /api/telegram/webhook  — Telegram webhook receiver
GET  /api/cron/price-sync   — (cron protected)
GET  /api/cron/news-fetch   — (cron protected)
GET  /api/cron/sector-flow  — (cron protected)
GET  /api/cron/macro-fetch  — (cron protected)
GET  /api/cron/alert-check  — (cron protected)
```

---

## Telegram Bot

### Push Alerts (bot → you)
| Trigger | Condition | Message |
|---|---|---|
| Price drop | Any holding down >3% in a session | `⚠️ NVDA -4.2% · 現價 $892` |
| Earnings eve | 24hr before earnings date | `📊 AAPL 財報明天公布 · EPS 預期 $1.34` |
| FED eve | 48hr before FOMC | `🏦 FOMC 利率決策 後天 · 市場預期不變` |
| Sector crowding new high | sector percentile crosses 90 | `🌡 科技板塊擁擠度創新高 · 92分位` |

Cooldown: 4 hours per alert type per ticker to prevent spam.

### Commands (you → bot)
| Command | Response |
|---|---|
| `/portfolio` | Total value, top 5 holdings, today's P&L |
| `/news` | Last 5 news items across held tickers |
| `/alerts` | List current alert status (on/off) |

---

## Frontend Pages

### `/` — Dashboard
Main command center. Grid layout:
- Top bar: total value, today's delta, last-sync time, FED countdown pill
- Col 1: Holdings list + sector bar chart
- Col 2: Sector crowding heatmap
- Col 3 (tall): News feed
- Row 2 span: ETF money flow bars
- Row 3: Events calendar countdown + Telegram status

### `/portfolio`
Full holdings table with editable rows. CSV import button (drag-and-drop). Manual add form. Per-holding P&L, cost basis, current price.

### `/news`
Full news feed with category filter tabs (All / Earnings / Macro / FED). Infinite scroll. Click → opens original article.

### `/sectors`
Sector crowding heatmap (expanded). Historical crowding chart per sector (line chart, 90-day). ETF flow breakdown table.

### `/flow`
ETF inflow/outflow bar chart. Timeframe selector (1D / 1W / 1M). Sankey diagram of sector rotation (v2 placeholder in v1).

---

## Sector Crowding Calculation

Finnhub/Polygon free tiers don't expose a direct "crowding" score. We compute it as:

```
crowding_score = weighted average of:
  - RSI(14) of sector ETF (XLK, XLV, etc.)      weight: 40%
  - 30-day price return vs SPY (relative strength) weight: 30%
  - ETF net flow 5-day sum (normalized)           weight: 30%

percentile = rank of current score vs rolling 252-day history
```

This runs inside the `sector-flow` cron job. Values stored in `sector_data`.

**Rate limit note:** Polygon.io free tier is capped at 5 requests/minute. The `sector-flow` job fetches data for ~11 sector ETFs, so requests must be batched with 200ms delays between calls. Total job runtime ~3 seconds, well within the 60-second Vercel function timeout.

---

## Environment Variables

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Market APIs
FINNHUB_API_KEY=
POLYGON_API_KEY=
FRED_API_KEY=               # free at fred.stlouisfed.org

# Telegram
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=           # your personal chat ID

# Security
CRON_SECRET=                # auto-set by Vercel for cron auth
```

---

## Verification Plan

1. **Portfolio import** — upload a sample Firstrade CSV, confirm holdings appear with correct shares/cost
2. **Price sync** — trigger `/api/cron/price-sync` manually, confirm `holdings.current_price` updates
3. **News fetch** — trigger `/api/cron/news-fetch`, confirm news appears filtered to held tickers
4. **Sector heatmap** — trigger `/api/cron/sector-flow`, confirm color-coded heatmap renders
5. **ETF flow** — check `/api/flow` returns flow data, bars render in dashboard
6. **Telegram alert** — manually set a holding price to trigger drop condition, confirm bot message arrives
7. **Telegram commands** — send `/portfolio` in Telegram, confirm bot replies with holdings summary
8. **Dashboard layout** — open on mobile (375px) and desktop (1440px), verify no layout overflow
