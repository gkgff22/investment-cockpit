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
