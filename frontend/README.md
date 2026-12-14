# Frontend Workspace (`frontend/`)

This directory contains the Lens web application, build-time static prerendering and sitemap generators, data seeding/upload scripts, and committed GeoJSON and CSV datasets.

## Directory Layout

- `src/`: React 19 + TypeScript application (`pages/`, `map/`, `components/`, `config/`, `lib/`).
- `api/`: Vercel serverless redirect handler (`legacy-redirect.js`) and generated `legacy-routes.js`.
- `scripts/`: TypeScript pipeline scripts (`seed-*.ts`, `upload-r2.ts`, `upload-geo.ts`, `db-export.ts`, `db-restore.ts`, `generate-sitemap.ts`, `prerender.ts`) and Python extraction/scraping scripts under `scripts/py/`.
- `data-sets/`: Committed GeoJSON (`geo/`), clean PSGC-keyed CSV/JSON overlays (`data/clean/`), raw extracts (`data/raw/`), original PSA/COA source files (`source/`), and DB backup CSV snapshots (`backup/`).
- `public/`: Static assets (`lens.png`, `lens.svg`, `ph.svg`, `og-image.png`) plus generated `sitemap.xml` and `robots.txt`.
- `vercel.json`: Clean URL config, `/region/:slug` permanent redirect, `/geo-cdn/*` R2 rewrite, and `/province/:slug` + `/municipality/:slug` redirect rewrites.

## Scripts

Run from `frontend/`:

| Script | Command | Description |
| :--- | :--- | :--- |
| `dev` | `vite` | Start Vite dev server at `http://localhost:5173`. |
| `dev:docker` | `vite --mode docker` | Start Vite in `docker` mode. |
| `build` | `tsc -b && tsx scripts/generate-sitemap.ts && vite build && tsx scripts/prerender.ts` | Typecheck, regenerate `sitemap.xml`/`robots.txt`/`api/legacy-routes.js`, build bundle, and prerender 1,749 HTML routes into `dist/`. |
| `lint` | `eslint .` | Run ESLint. |
| `preview` | `vite preview` | Serve built `dist/` output locally. |
| `setup` | `npm run upload:r2 && npm run seed:all` | Upload GeoJSON to Cloudflare R2 and run all Postgres seed scripts. |
| `restore` | `npm run upload:r2 && npm run db:restore` | Upload GeoJSON to Cloudflare R2 and restore Postgres from `data-sets/backup/*.csv`. |
| `upload:r2` | `tsx --env-file=.env scripts/upload-r2.ts` | Gzip-compress and upload `data-sets/geo/**/*.json` to Cloudflare R2 (skips matching MD5 ETags). |
| `upload:geo` | `tsx --env-file=.env scripts/upload-geo.ts` | Upload `data-sets/geo/**/*.json` to the Supabase Storage `geo` bucket (`SKIP_EXISTING=1` supported). |
| `seed:all` | Chains `seed:db` through `seed:custom-elections` | Populate all Postgres tables from `data-sets/geo/` and `data-sets/data/clean/`. |
| `seed:db` | `tsx --env-file=.env scripts/seed-db.ts` | Upsert `regions`, `provinces`, and `municities` metadata. |
| `seed:bgy` | `tsx --env-file=.env scripts/seed-bgy.ts` | Upsert `barangays` metadata from `data-sets/geo/municities/bgy/meta.json`. |
| `seed:stats` | `tsx --env-file=.env scripts/seed-stats.ts` | Upsert `division_stats` `level` and `area_km2` (statutory Table A JSON with geodesic fallback). |
| `seed:pop` | `tsx --env-file=.env scripts/seed-pop.ts` | Upsert 2010/2015/2020/2024 census counts and recompute `density_2024` and `pct_change_2020_2024`. |
| `seed:agesex` | `tsx --env-file=.env scripts/seed-agesex.ts` | Upsert 2020 CPH household male/female totals and 5-year age bands. |
| `seed:gdp` | `tsx --env-file=.env scripts/seed-gdp.ts` | Upsert 2022-2024 GDP figures into `division_stats`. |
| `seed:afr` | `tsx --env-file=.env scripts/seed-afr-assets.ts` | Upsert COA CY 2024 total assets into `division_stats`. |
| `seed:custom-elections` | `tsx --env-file=.env scripts/seed-custom-elections.ts` | Upsert built-in 2022 presidential election dataset and values. |
| `db:export` | `tsx --env-file=.env scripts/db-export.ts` | Export all 7 Postgres tables to `data-sets/backup/*.csv`. |
| `db:restore` | `tsx --env-file=.env scripts/db-restore.ts` | Restore all 7 Postgres tables from `data-sets/backup/*.csv` in FK-safe order. |
| `convert:pop` | `scripts/py/.venv/bin/python scripts/py/convert_population.py` | Rebuild `data-sets/data/clean/popcen_2010_2024.csv` from PSA source workbooks. |
| `convert:area` | `scripts/py/.venv/bin/python scripts/py/extract_area.py` | Extract PSA Table A statutory land areas to `data-sets/data/clean/pdf_land_area.json`. |
| `enrich:area` | `tsx scripts/enrich-geo-area.ts` | Write `pdf_land_area.json` values (with geodesic fallback) into local `data-sets/geo/` JSON files. |
| `scrape:comelec` | `scripts/py/.venv/bin/python scripts/py/scrape_comelec.py --base-dir scripts/py/data` | Scrape 2022 COMELEC transparency results into `scripts/py/data/`. |
| `map:comelec` | `tsx scripts/map-comelec-president.ts` | Aggregate scraped COMELEC files into `data-sets/data/clean/elections_2022_president_all.csv`. |

See [../README.md](../README.md) and [../docs/DEVELOPMENT.md](../docs/DEVELOPMENT.md) for environment variables and setup steps.
