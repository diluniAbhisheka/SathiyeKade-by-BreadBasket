# Sathiye Kade (සතියේ කඩේ) — AI-Powered Hyperlocal Grocery Decision Support

**Built for AI Kasthiram DevFest Sri Lanka 2026**

Sathiye Kade helps shoppers in Kandy, Sri Lanka discover nearby supermarkets, neighborhood kades, local farmers, and home gardeners, calculate road or approximate travel impact, scan handwritten multilingual shopping lists and printed receipts (Sinhala, Tamil, English, Singlish), import or confirm shop prices, and evaluate **Cheapest**, **Best Value**, and **Convenient** single-shop or 2-shop split shopping plans — **without requiring paid Google Maps APIs or a billing-enabled Google Cloud account**.

---

## Zero-Cost Architecture & Key Features

### 1. OpenStreetMap Mapping & Free-Tier Routing (No Paid Maps Key Required)
- **Zero-Cost Default**: Runs completely without `GOOGLE_MAPS_API_KEY`. Google Places and Routes APIs are **strictly optional** and disabled by default (`ENABLE_GOOGLE_MAPS=false`).
- **Interactive OpenStreetMap (`src/components/OpenStreetMapView.tsx`)**: Powered by Leaflet + OpenStreetMap tiles (`© OpenStreetMap contributors`) with color-coded supplier pins, road/approximate route polylines, and click-to-pin collection locations.
- **Free Shop Discovery (`GET /api/shops/discover`)**: Queries OpenStreetMap Overpass API (`ENABLE_OSM_DISCOVERY=true`) for supermarkets, kades, greengrocers, markets, and farm shops around Kandy, with 10-minute server caching, deduplication, and zero fabricated prices.
- **Free Road Routing (`POST /api/routes/matrix`, `POST /api/routes/compute`)**: Uses the free OSRM routing service (`ENABLE_OSRM_ROUTING=true`, configurable HTTPS `OSRM_BASE_URL` with SSRF validation) for single-shop and 2-shop split routes with road polylines and turn-by-turn steps.
- **Clearly Labelled Approximate Distance Fallback**: Whenever routing is disabled (`ZERO_COST_DEMO_MODE=true`), rate-limited, or temporarily unreachable, the backend gracefully returns HTTP 200 with clearly labelled `approximate_estimate` distances (`Haversine × 1.32` Kandy road tortuosity factor) and UI badges (`Approximate Distance`).

### 2. Supplier Profile & Collection Location Registration
- **All Local Producers Welcome (`SupplierRegistrationModal.tsx`)**: **Supermarkets**, **Neighborhood Kades**, **Local Farmers**, and **Home Gardeners** can register their supplier profile, operating hours, pickup/collection notes, parking capacity, card acceptance, and exact OpenStreetMap collection pin.
- **Zero-Cost Demo & Firestore Sync**: Works immediately in Zero-Cost Demo Mode (saved in browser `localStorage` alongside two clearly labelled Kandy farmer/home-gardener demo profiles) and automatically persists to Firestore (`/supplierProfiles/{supplierId}`) when signed in.

### 3. Gemini AI List & Receipt Extraction + Mandatory User Confirmation
- **Multilingual Scanning (`POST /api/extract-list`, `ScannerModal.tsx`)**: Extracts items, quantities, units, and printed receipt prices in Sinhala, Tamil, English, and Singlish via server-side `@google/genai` (key never exposed to client).
- **Receipt Price Review & CSV Importer (`ReceiptPriceReviewModal.tsx`, `CsvPriceImportModal.tsx`)**: Normalizes package sizes (`src/utils/priceNormalization.ts`) and enforces explicit user review/confirmation before saving. Never invents prices.
- **6-Tier Data Provenance**: Every price and route clearly distinguishes `Verified`, `Merchant-Reported`, `Community-Reported`, `Estimated`, `Demo Data`, and `Missing`, plus `OSM Road Route`, `Verified Google Route`, and `Approximate Distance`.

### 4. Deterministic Recommendation & Sustainability Engine (`src/utils/kandyRecommendations.ts`)
- **Cheapest**: Minimizes grocery basket cost while strictly requiring complete-basket availability (single-shop or 2-shop split); explicitly flags incomplete plans and missing items.
- **Best Value**: Balances basket cost, travel fuel cost, road/queue time, stock coverage, payment methods, parking, crowds, and shopper priorities.
- **Convenient**: Prioritizes fewer shop stops, shorter travel/queue time, and easier parking.
- **Sustainability Impact (`src/utils/sustainability.ts`)**: Computes additional travel distance, petrol use, and CO₂ impact using configurable Sri Lankan fuel/vehicle assumptions.

### 5. Security, Configurable Limits & Hardened Firestore Rules
- **Configurable Limits (`server.ts`, `server/rateLimiter.ts`)**: Per-IP rate limits (`RATE_LIMIT_*`) and daily budgets (`MAX_DAILY_*`) protect Gemini, OSM Overpass, OSRM, and optional Google Maps endpoints.
- **SSRF Protection (`server/osmRoutingService.ts`)**: Custom `OSRM_BASE_URL` and `OSM_OVERPASS_URL` values are validated to require HTTPS and block localhost, RFC1918 private networks, and cloud metadata IPs.
- **Hardened Firestore Rules (`firestore.rules`)**: Default-deny catch-all, strict field allowlists, verified-email checks, merchant/supplier non-escalation (`verifiedMerchant == false`, `verifiedSupplier == false` on create & immutable on update), and lat/lng bounds validation.

---

## Setup & Local Development

### Prerequisites
- Node.js 20+
- Optional: `GEMINI_API_KEY` for live AI image/receipt scanning
- Optional: Firebase project config (`firebase-applet-config.json`) for cloud persistence
- **Not required**: `GOOGLE_MAPS_API_KEY` or a Google Cloud billing account

### Environment Variables
Copy `.env.example` to `.env`:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `ZERO_COST_DEMO_MODE` | `false` | Set to `true` to disable all external map/routing network requests and use local suppliers + approximate distances. |
| `ENABLE_OSM_DISCOVERY` | `true` | Enable free OpenStreetMap Overpass shop discovery in Kandy. |
| `ENABLE_OSRM_ROUTING` | `true` | Enable free OSRM road distance & multi-stop route calculations. |
| `OSRM_BASE_URL` | `https://router.project-osrm.org` | Optional self-hosted or public HTTPS OSRM server (SSRF-checked). |
| `ENABLE_GOOGLE_MAPS` | `false` | Strictly optional opt-in for Google Places/Routes. Never enabled by default. |
| `GOOGLE_MAPS_API_KEY` | *(unset)* | Optional server-side Google Maps key (only used when `ENABLE_GOOGLE_MAPS=true`). |
| `GEMINI_API_KEY` | *(unset)* | Server-side Gemini API key for `POST /api/extract-list`. Never prefix with `VITE_`. |
| `RATE_LIMIT_EXTRACT_PER_MIN` | `15` | Per-IP minute limit for AI extraction. |
| `RATE_LIMIT_DISCOVER_PER_MIN` | `20` | Per-IP minute limit for shop discovery. |
| `RATE_LIMIT_ROUTES_PER_MIN` | `30` | Per-IP minute limit for routing endpoints. |
| `MAX_DAILY_OSM_DISCOVERY_REQUESTS` | `120` | Daily server budget for Overpass calls (falls back gracefully to local/demo registry). |
| `MAX_DAILY_OSRM_REQUESTS` | `300` | Daily server budget for OSRM calls (falls back gracefully to approximate distances). |
| `MAX_DAILY_GEMINI_REQUESTS` | `200` | Daily server budget for Gemini extraction calls. |

### OpenStreetMap & OSRM Usage Policy
- Respect the [OpenStreetMap Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/), [Overpass API Policy](https://wiki.openstreetmap.org/wiki/Overpass_API), and [OSRM Public Demo Server limits](http://project-osrm.org/).
- Sathiye Kade enforces 10-minute server caching, per-IP rate limits, daily request caps, client deduplication, and `© OpenStreetMap contributors` attribution. For heavy production traffic, point `OSRM_BASE_URL` to a self-hosted OSRM instance.

### Commands
```bash
npm install
npm run dev                  # Start Express + Vite dev server on http://localhost:3000
npm test                     # Run unit & integration test suites
npm run lint                 # TypeScript type-checking (tsc --noEmit)
npx eslint firestore.rules   # Validate Firestore security rules
npm run build                # Production frontend build
npm start                    # Production server
```
