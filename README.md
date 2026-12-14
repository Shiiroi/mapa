# Lens

[![Version](https://img.shields.io/badge/version-1.1.0-1a4d2e.svg)](https://github.com/Shiiroi/mapa/releases/tag/v1.1.0)
[![License: MIT](https://img.shields.io/badge/License-MIT-1a4d2e.svg)](https://github.com/Shiiroi/mapa/blob/main/LICENSE)
[![Part of mapaPH](https://img.shields.io/badge/ecosystem-mapaPH-1a4d2e.svg)](https://www.mapaph.com)

Lens is an interactive choropleth map visualizer and GeoJSON boundary export tool for Philippine administrative divisions. It covers country, region, province, city/municipality, and barangay levels. Lens is part of the open-source [mapaPH](https://www.mapaph.com) ecosystem.

Live application: [lens.mapaph.com](https://lens.mapaph.com)

> Lens is an independent civic project. It is not affiliated with or endorsed by the Philippine Statistics Authority (PSA) or any government agency.

## Table of Contents

- [Features](#features)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Getting Started](#getting-started)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Interactive Multi-Level Map**: Switch between country, 18 regions, 82 provinces (84 province-tier entries including Metro Manila and the BARMM Special Geographic Area), 1,642 cities and municipalities (149 cities, 1,493 municipalities, including the 8 BARMM SGA municipalities), and 42,000+ barangays.
- **RFC 7946 GeoJSON Export**: Export vector boundaries in WGS 84 (EPSG:4326) keyed by 10-digit PSGC strings.
- **Pre-Loaded Civic Metrics**: Inspect 2010 to 2024 PSA census populations, 2020 household age/sex distributions, regional and HUC GDP (constant 2018 prices), and COA CY 2024 municipal financial audit total assets.
- **2025 to 2026 Boundary Alignments**: Reflects statutory and judicial updates, including the transfer of Sulu to Region IX (E.O. No. 91, s. 2025), Negros Island Region (R.A. 12000), Cotabato City and 8 BARMM SGA municipalities, and the Taguig-Makati BGC and 10 EMBO barangays transfer (SC G.R. No. 235316).
- **Custom CSV Overlays**: Upload browser-local, session-only single-value or multi-series CSV datasets keyed by 10-digit `psgc` (also accepting `province` or `city_mun` key columns), alongside the built-in COMELEC 2022 presidential election results.
- **Pre-Rendered Place Profiles & Directory**: Build-time static HTML generation across 1,749 routes (`/`, `/directory`, `/faq`, `/privacy`, `/terms`, plus every region, province-tier entry, and city/municipality) with persistent place dossiers, PHLPost ZIP codes, barangay tables, and bordering LGUs.
- **Place Comparison**: Compare demographic, economic, and custom overlay metrics between any two administrative divisions side by side.
- **Distribution Visualizer**: Inspect sub-level population, area, GDP, and asset breakdowns with stacked distribution bars and sortable tables.
- **Ecosystem Integration**: Links directly to the [mapaPH Tools](https://www.mapaph.com/tools) suite from the geographic navigation sidebar.

## Architecture & Tech Stack

Lens separates static boundary geometry files from relational statistical data:

| Component | Technology | Role |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite 8, TypeScript, Tailwind CSS 4, React Router 7 | Client-side SPA hosted on Vercel with build-time static HTML pre-rendering (`scripts/prerender.ts`) and 308 edge redirects (`api/legacy-redirect.js`). |
| **Map & Charts** | Leaflet / `react-leaflet`, Recharts, TanStack Table | Interactive polygon rendering with fixed Log-Jenks-derived choropleth breaks for built-in metrics, quantile breaks for custom numeric CSVs, and dominant/lead/share/head-to-head modes for multi-series overlays. |
| **Vector Storage CDN** | Cloudflare R2 | Pre-chunked, gzip-compressed GeoJSON files served with immutable cache headers and a same-origin Vercel rewrite proxy (`/geo-cdn/*`). |
| **Fallback Storage** | Supabase Storage (`geo` bucket) | Automatic failover if direct R2 CDN and the `/geo-cdn/*` proxy fail. |
| **Tabular Database** | Supabase (PostgreSQL + PostgREST) | Read-only public tables (`regions`, `provinces`, `municities`, `barangays`, `division_stats`, `custom_datasets`, `custom_dataset_values`) with row-level security enabled. |
| **Data Fetching** | TanStack Query | Client-side caching and query lifecycle management for map layers and stats. |

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for pipeline details and folder layout.

## Getting Started

### Prerequisites

- Node.js 20 or higher
- pnpm 9 or higher
- A Supabase project
- A Cloudflare R2 bucket (used by `pnpm setup` and `pnpm restore`, or use Supabase Storage directly via `pnpm upload:geo`)
- Python 3.11+ (optional; only needed to regenerate population, land area, or COMELEC scraper datasets)

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/Shiiroi/mapa.git
cd mapa/frontend
pnpm install
```

### Environment Configuration

Create `frontend/.env` from `frontend/.env.example`:

| Variable | Scope | Required | Description |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Client & scripts | Yes | Supabase project URL (`SUPABASE_URL` also accepted in scripts). |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client | Yes | Public anon/publishable key for read-only browser queries. |
| `SUPABASE_SERVICE_ROLE_KEY` | Scripts only | For seeding/geo upload | Service role key used by seed, export, restore, and Supabase Storage scripts. Never expose to the client. |
| `VITE_GEO_CDN_URL` | Client | Optional | Public Cloudflare R2 CDN base URL. If omitted, browser fetches try `/geo-cdn/*` then Supabase Storage. |
| `R2_ACCOUNT_ID` | Scripts only | For `upload:r2` | Cloudflare account ID for S3-compatible R2 uploads. |
| `R2_ACCESS_KEY_ID` | Scripts only | For `upload:r2` | R2 API access key ID. |
| `R2_SECRET_ACCESS_KEY` | Scripts only | For `upload:r2` | R2 API secret access key. |
| `R2_BUCKET` | Scripts only | Optional | Target R2 bucket name (defaults to `mapa-geo`). |
| `SKIP_EXISTING` | Scripts only | Optional | Set to `1` when running `pnpm upload:geo` to skip files already in Supabase Storage with matching byte size. |

If you self-host on Vercel with your own R2 bucket, update the `/geo-cdn/:path*` rewrite destination in [`frontend/vercel.json`](./frontend/vercel.json) to point to your R2 public domain.

### Database & Geo Setup

Apply the SQL migrations in `supabase/migrations/` to your Supabase project, then upload geometry and populate Postgres:

```bash
cd frontend

# Option A: upload GeoJSON to Cloudflare R2 + seed from clean CSVs
pnpm setup

# Option B: upload GeoJSON to Cloudflare R2 + restore from committed DB backup snapshots
pnpm restore

# Option C: use Supabase Storage instead of Cloudflare R2
pnpm upload:geo && pnpm seed:all
# or: pnpm upload:geo && pnpm db:restore
```

### Development & Build

```bash
cd frontend
pnpm dev      # Start local dev server at http://localhost:5173
pnpm lint     # Run ESLint across the frontend
pnpm build    # Typecheck, generate sitemap/legacy routes, build bundle, and prerender 1,749 routes
pnpm preview  # Preview the production dist/ build locally
```

Full setup instructions, seed script references, and data regeneration workflows are documented in [docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md).

## Documentation

- [Architecture & Project Structure](./docs/ARCHITECTURE.md)
- [Development Setup & Data Pipeline](./docs/DEVELOPMENT.md)
- [GeoJSON Format & Export Specifications](./docs/GEOJSON_FORMAT.md)
- [Data Sources & Methodology](./docs/DATA_SOURCES.md)
- [Boundary Corrections Changelog](./DATA_CORRECTIONS.md)
- [Frontend Workspace Reference](./frontend/README.md)
- [mapaPH Hub Documentation](https://www.mapaph.com/docs/lens)

## Contributing

Bug reports, code fixes, and sourced boundary/data corrections are welcome. Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request and review the [Code of Conduct](./CODE_OF_CONDUCT.md).

## License

- Source code: [MIT License](./LICENSE)
- Boundary data: Derived from open public domain and open-licensed sources (PSA, NAMRIA, UN OCHA). Attribution is required when redistributing boundary files. See [`NOTICE.md`](./NOTICE.md) and [docs/DATA_SOURCES.md](./docs/DATA_SOURCES.md).
