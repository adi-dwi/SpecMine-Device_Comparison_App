# SpecMine Database Performance Baseline

**Measured:** 2026-11-19 (local time)  
**Dataset:** 966 devices from `backend/data/db.json`; test users and library data were created only in the disposable database.  
**Engine:** PGlite 0.5.16 running PostgreSQL 18.6 WASM, exposed to the app through the PostgreSQL wire protocol on loopback.  
**Method:** `ANALYZE devices`, followed by `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` for the catalog and library query shapes. No production database was contacted.

## Results

| Query | Rows returned/matched | Execution time | Main plan | Sort |
|---|---:|---:|---|---|
| Phones, page 1 count | 951 matching | 1.120 ms | Sequential scan of 966 devices | None |
| Phones, page 1 data (24 rows) | 951 matching | 1.300 ms | Sequential scan, then limit | Top-N heapsort, 66 KB |
| Phones, offset 912, limit 24 | 24 returned | 2.342 ms | Sequential scan, then limit | Quicksort of 936 rows, 964 KB |
| Phones + Samsung + available + price <= 100,000 + RAM â‰¥ 8 GB, count | 37 matching | 0.914 ms | Sequential scan of 966 devices | None |
| Same combined filters, page data | 24 returned | 2.220 ms | Sequential scan, then limit | Quicksort, 53 KB |
| Phone substring search `Samsung`, count | 92 matching | 1.096 ms | Sequential scan of 966 devices | None |
| Phone substring search `Samsung`, page data | 24 returned | 1.085 ms | Sequential scan, then limit | Top-N heapsort, 65 KB |
| Comparison lookup for two IDs | 2 returned | 0.038 ms | Index scan using `devices_pkey` | None |
| Favorites with device join | 1 returned | 0.082 ms | `user_favorites_pkey` bitmap scan + `devices_pkey` index scan | Quicksort, 17 KB |
| Saved comparisons for one user | 1 returned from 13 table rows | 0.042 ms | Sequential scan | Quicksort, 17 KB |

The first phones count and data query touched 69 shared buffers, all reported as hits and zero shared reads. These are engine-reported measurements for this PGlite run, not native PostgreSQL storage or network timings.

An additional equality probe (`brand = 'Apple'`, ordered by brand/model/id, limit 24) used an index-only scan on `idx_devices_catalog_search` and returned 24 rows in 0.072 ms. The substring predicate uses `%Samsung%`; its page query chose a sequential scan. The brand/model index can help equality and ordering cases but does not make the substring predicate selective.

## Interpretation and limits

- Catalog filter and count queries scan the small full catalog. The current 966-row dataset does not demonstrate a need for a trigram index or caching.
- The high-offset page sorts hundreds of matching rows. The observed difference is limited to this small dataset and cannot predict production scale.
- Favorites use existing primary-key indexes for both the user filter and device join. Saved-comparison lookup scans and sorts; only 13 total test rows existed, so this does not establish a production bottleneck or justify a new index.
- `GET /api/devices` performs separate count and page queries. The API integration run confirmed both worked through the PGlite PostgreSQL protocol server.
- These timings are not a production performance baseline. PGlite is a single PostgreSQL engine compiled to WASM with a connection multiplexer; it does not model a normal PostgreSQL service's disk, network, concurrency, or deployment configuration. No production latency, capacity, or optimization improvement is claimed.

## Repeatability

Queries were generated from `backend/repositories/deviceQuery.js` with `category=phones`, page size 24, and the documented filter combinations. Comparison and library SQL shapes match the current repository queries. The PGlite package and database files were kept under `.tmp-pglite` during the verification session; they are not application dependencies or a committed database service.

