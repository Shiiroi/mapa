# Development Setup & Data Pipeline

## Prerequisites

- Node.js 20+
- pnpm 9+
- A Supabase project
- A Cloudflare R2 bucket (used by `pnpm setup` and `pnpm restore`, or use Supabase Storage directly via `pnpm upload:geo`)
- Python 3.11+ (optional; only required to regenerate `popcen_2010_2024.csv`, `pdf_land_area.json`, or COMELEC election scrapes)

## 1. Install

```bash
cd frontend
pnpm install
```

For the optional Python scripts (`convert:pop`, `convert:area`, `scrape:comelec`):

```bash
cd frontend/scripts/py
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

## 2. Environment

Create `frontend/.env` using `frontend/.env.example` as a starting point:

| Variable | Used by | Required | Notes |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Frontend & scripts | Yes | Supabase project URL (`SUPABASE_URL` is also accepted by CLI scripts). |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Frontend | Yes | Public anon/publishable key for read-only browser queries. |
| `SUPABASE_SERVICE_ROLE_KEY` | CLI scripts | For seeding/geo upload | Service role key for `seed:*`, `db:*`, and `upload:geo`. Never expose to the client. |
| `VITE_GEO_CDN_URL` | Frontend | Optional | Public Cloudflare R2 CDN base URL (without trailing slash). |
| `R2_ACCOUNT_ID` | `upload:r2` | For R2 upload | Cloudflare account ID. |
| `R2_ACCESS_KEY_ID` | `upload:r2` | For R2 upload | R2 S3-compatible access key ID. |
| `R2_SECRET_ACCESS_KEY` | `upload:r2` | For R2 upload | R2 S3-compatible secret access key. |
| `R2_BUCKET` | `upload:r2` | Optional | R2 bucket name (defaults to `mapa-geo`). |
| `SKIP_EXISTING` | `upload:geo` | Optional | Set to `1` to skip files already in Supabase Storage with matching byte size. |

Note: `frontend/.env.example` also lists `SUPABASE_DB_URL` and `CLOUDFLARE_API_TOKEN`, which are not read by any script or runtime module in the current codebase.

```bash
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-anon-or-publishable-key>

# Server-side scripts only (never expose to the client)
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>

# Cloudflare R2 CDN (required for pnpm upload:r2 / setup / restore)
VITE_GEO_CDN_URL=https://pub-<your-bucket-id>.r2.dev
R2_ACCOUNT_ID=<your-cloudflare-account-id>
R2_ACCESS_KEY_ID=<your-r2-access-key-id>
R2_SECRET_ACCESS_KEY=<your-r2-secret-access-key>
R2_BUCKET=mapa-geo
```

If deploying your own Vercel instance with a different R2 bucket, also update the `/geo-cdn/:path*` rewrite destination in [`frontend/vercel.json`](../frontend/vercel.json).

## 3. Apply database schema

Run the SQL migrations in `supabase/migrations/` in filename order against your Supabase project.

## 4. Seed database and upload geo

**Clean seed** (seeds from source CSVs; recommended for reproducible builds):

```bash
cd frontend
pnpm setup
```

`setup` runs `upload:r2` then `seed:all`, reading `data-sets/geo/` and `data-sets/data/clean/*.csv`.

**Restore from backup** (mirrors the database from committed CSV snapshots; faster):

```bash
cd frontend
pnpm restore
```

`restore` runs `upload:r2` then `db:restore`, reading `data-sets/backup/<table>.csv`.

If you do not use Cloudflare R2 and want to serve geometry solely from Supabase Storage's `geo` bucket, run `pnpm upload:geo` in place of `upload:r2`:

```bash
cd frontend
pnpm upload:geo && pnpm seed:all
# or: pnpm upload:geo && pnpm db:restore
```

| Command | What it does |
| :--- | :--- |
| `pnpm setup` | Upload geo to R2 + seed Postgres from clean source data |
| `pnpm restore` | Upload geo to R2 + restore Postgres from `data-sets/backup/*.csv` |
| `pnpm seed:all` | Seed Postgres only (no geo upload) |
| `pnpm upload:r2` | Gzip-compress and upload `data-sets/geo/**` to Cloudflare R2 |
| `pnpm upload:geo` | Upload `data-sets/geo/**` to Supabase Storage `geo` bucket (`SKIP_EXISTING=1` supported) |
| `pnpm convert:pop` | Rebuild `data-sets/data/clean/popcen_2010_2024.csv` from PSA source workbooks |
| `pnpm convert:area` | Extract statutory land areas from PSA Table A PDF to `pdf_land_area.json` |
| `pnpm enrich:area` | Write `pdf_land_area.json` values (with geodesic fallback) into `data-sets/geo/**` |
| `pnpm db:export` | Dump all 7 Postgres tables to `data-sets/backup/*.csv` |
| `pnpm db:restore` | Restore Postgres from `data-sets/backup/*.csv` |
| `pnpm scrape:comelec` | Crawl 2022 COMELEC transparency portal into `scripts/py/data/` |
| `pnpm map:comelec` | Aggregate COMELEC scrape into `data-sets/data/clean/elections_2022_president_all.csv` |
| `pnpm build` | Typecheck (`tsc -b`), generate sitemap/legacy routes, build bundle, and prerender 1,749 routes |
| `pnpm lint` | Run ESLint |
| `pnpm preview` | Preview built `dist/` bundle locally |

Individual seeders for partial updates: `seed:db`, `seed:bgy`, `seed:stats`, `seed:pop`, `seed:agesex`, `seed:gdp`, `seed:afr`, `seed:custom-elections`.

Land area at the country, region, province, and city/municipality levels uses statutory values from the official PSA Table A publication. Run `pnpm convert:area` then `pnpm enrich:area` to refresh `data-sets/geo/` from `area.pdf`, then seed with `pnpm seed:stats`.

Population is owned by `seed:pop`, which reads `data-sets/data/clean/popcen_2010_2024.csv` (2010/2015/2020/2024 census counts down to city/municipality, plus 2024 down to barangay) and recomputes `density_2024` and `pct_change_2020_2024`. Run `seed:pop` after `seed:stats`, which owns `area_km2`.

`setup` needs `data-sets/geo/` and `data-sets/data/clean/`; `restore` needs `data-sets/geo/` and `data-sets/backup/`. `data-sets/data/raw/` and `data-sets/source/` are provenance only (though `generate-sitemap.ts` and `prerender.ts` read `data-sets/data/clean/` and `data-sets/data/raw/psgc.csv` at build time).

## 5. Run and build the app

```bash
pnpm dev
```

Open `http://localhost:5173`. To verify production output with prerendered HTML dossiers:

```bash
pnpm build
pnpm preview
```

## Data pipeline overview

```text
data-sets/source/*.xlsx / area.pdf     # PSA source workbooks & Table A PDF
        ├── convert:pop  ──► data-sets/data/clean/popcen_2010_2024.csv
        └── convert:area ──► data-sets/data/clean/pdf_land_area.json ──► enrich:area
                                                                              │
data-sets/geo/                         # Boundaries + area (committed) ◄──────┘
data-sets/data/clean/*.csv / *.json    # PSGC-keyed overlays & PHLPost ZIP codes (committed)
        │
        ├── seed:db / seed:bgy / seed:stats / seed:pop / seed:agesex / seed:gdp / seed:afr / seed:custom-elections
        │       └──► Postgres (metadata + division_stats + custom_datasets + custom_dataset_values)
        │
        ├── upload:r2  ──► Cloudflare R2 (primary CDN, gzipped)
        ├── upload:geo ──► Supabase Storage geo bucket (fallback origin)
        └── pnpm build ──► public/sitemap.xml + api/legacy-routes.js + dist/ (prerendered HTML)

Optional regeneration (elections):
  scrape:comelec -> map:comelec -> data-sets/data/clean/elections_2022_president_all.csv -> seed:custom-elections -> db:export

Backup snapshot:
  db:export -> data-sets/backup/*.csv  (refresh after DB changes; used by pnpm restore)
```

GDP values use PSA constant 2018 prices (real terms), which are appropriate for trend lines and growth rates.

Boundaries are split into per-province and per-municity files with manifest indexes so the app loads only the geometry the current view needs.

## Regenerating election data from scratch (optional)

The repository ships with pre-built 2022 presidential election results, so no scraping is required for a standard deployment; `pnpm setup` or `pnpm restore` loads them automatically. Details on how that data was assembled are in [GEOJSON_FORMAT.md](./GEOJSON_FORMAT.md#2022-presidential-election-data).

If you want to re-scrape and rebuild it yourself, Python 3.11+ and the scraper virtualenv are required (see Prerequisites above).

### 1. Fast Scrape (Regions, Provinces, Cities/Municipalities only)

By default, the scraper runs to the city/municipality tier (`--max-rank citymun`). This is a fast crawl taking only a few minutes. Because municipality COCs contain the aggregated votes of all underlying barangays, this is sufficient for region, province, and city/municipality maps:

```bash
cd frontend

# Scrape down to city/municipality COCs (fast crawl)
pnpm scrape:comelec
pnpm map:comelec
pnpm seed:custom-elections
pnpm db:export                 # refresh committed database backup snapshot
```

### 2. Heavy Scrape (Barangays & Precincts)

If you need spatial shading inside the **Barangay** view tier, pass `--max-rank barangay`. This crawls individual clustered-precinct JSON files, taking several hours and ~3.3 GB of disk space:

```bash
cd frontend

# Scrape all the way down to precinct results (heavy crawl)
pnpm scrape:comelec -- --max-rank barangay
pnpm map:comelec && pnpm seed:custom-elections && pnpm db:export
```

### 3. Staged Scrape by Region

Because the scraper is resumable (it skips files already present on disk), you can stage the heavy barangay crawl one region at a time:

```bash
cd frontend

# Crawl NCR barangays only
pnpm scrape:comelec -- --max-rank barangay --only-region "NATIONAL CAPITAL REGION"
pnpm map:comelec && pnpm seed:custom-elections && pnpm db:export
```

Region names must match COMELEC's labels (for example `NATIONAL CAPITAL REGION`, not `NCR`).

Back to [README](../README.md).
