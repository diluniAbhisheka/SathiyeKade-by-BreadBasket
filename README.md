
# Sathiye Kade | සතියේ කඩේ | சத்தியே கடே

### The cheapest isn't always the smartest.

**Personalised Shopping. Sustainable Choices.**

Built for **AI Kasthiram – DevFest Sri Lanka 2026**  
**Team:** Bread Basket  
**Track:** Sustainability

---

## Overview

Sathiye Kade is an AI-powered personalised grocery decision-support platform designed to transform how Sri Lankan households shop for everyday essentials.

Rather than simply identifying the cheapest products, Sathiye Kade recommends shopping plans based on individual preferences, grocery prices, product availability, travel costs, time, freshness and convenience.

The platform connects shoppers with supermarkets, neighbourhood kades, local farmers and home gardeners, creating a more inclusive and sustainable local grocery ecosystem.

---

## The Problem

Finding the cheapest groceries does not necessarily result in the smartest shopping decision.

Shoppers must consider multiple factors:

- Rising grocery expenses
- Fragmented product and price information
- Transportation costs and travel time
- Product availability and freshness
- Parking difficulties and crowded stores
- Individual shopping preferences
- Limited visibility of small-scale local producers

Traditional price comparison platforms primarily focus on product prices without adequately considering the entire shopping journey.

Meanwhile, farmers and home gardeners may lack accessible digital channels to connect with nearby households.

---

## Our Solution

Sathiye Kade combines multilingual AI-powered grocery understanding with personalised multi-criteria shopping optimisation.

### Same Basket. Different Priorities. Different Recommendations.

| Shopper A | Shopper B |
|---|---|
| Budget-conscious student | Busy working parent |
| Prioritises savings | Prioritises time |
| Flexible shopping schedule | Limited shopping time |
| Willing to visit multiple stores | Prefers fewer stops |
| Promotion-focused | Convenience-focused |

Even with identical grocery lists, these shoppers can receive different recommendations based on their individual circumstances.

Our innovation lies in optimising the entire shopping journey rather than simply minimising grocery prices.

---

## Key Features

### Shopper Experience

- Personalised shopping profiles and preferences
- Hyperlocal vendor discovery
- Fresh arrivals and promotional stories
- Gemini-powered handwritten grocery list scanning
- Multilingual grocery extraction
- Voice-based and manual grocery entry
- Intelligent product matching
- Individual product price comparison
- Single-store and two-store basket optimisation
- Cheapest, Best Value and Convenient recommendations
- Interactive shopping maps
- Explainable recommendations
- Estimated sustainability impact
- Route guidance and arrival confirmation
- Community-driven shopping updates
- English, Sinhala and Tamil interfaces

### Seller Experience

The platform welcomes:

- Supermarkets
- Neighbourhood kades
- Local farmers
- Home gardeners

Sellers can:

- Register their supplier profiles
- Set shop or collection locations
- Configure opening hours and payment methods
- Provide parking capacity information
- Monitor inventory and dashboard statistics
- Publish fresh stock updates
- Share promotional offers and live stories
- Update product prices
- Manage stock availability
- Explore demand insights

Demand insights and selected dashboard statistics currently use demonstration data.

---

## Google AI Integration

### Google Gemini API

Gemini powers the application's multimodal grocery understanding capabilities.

The AI component processes:

- Handwritten shopping lists
- Printed grocery receipts
- English grocery inputs
- Sinhala grocery inputs
- Tamil grocery inputs
- Transliterated local grocery terminology

Gemini extracts structured information such as:

- Product names
- Quantities
- Measurement units
- Package sizes
- Explicitly visible receipt prices

The backend uses the Google Gen AI SDK with task-specific prompts and structured JSON responses.

Extracted information is presented for user review and confirmation before further processing.

### Google AI Studio

Google AI Studio supported:

- Application development
- Gemini API integration
- User interface development
- Backend implementation
- Debugging and iterative refinement

### Hybrid Intelligence

Sathiye Kade separates AI-powered understanding from numerical decision-making.

- Gemini interprets unstructured grocery inputs.
- Product matching resolves normalized grocery items.
- Deterministic optimisation evaluates shopping alternatives.
- Explainable recommendations communicate the reasoning.

This approach reduces reliance on generative AI for numerical calculations and improves transparency.

---

## Personalised Recommendation Engine

The recommendation engine evaluates candidate shopping plans using multiple decision factors:

| Factor | Consideration |
|---|---|
| Basket cost | Total grocery expenditure |
| Availability | Product stock and basket completeness |
| Travel cost | Estimated transportation expenses |
| Time | Travel and shopping duration |
| Freshness | Available freshness information |
| Parking | Parking convenience |
| Crowds | Estimated shopping congestion |
| Payment | Accepted payment methods |
| Promotions | Available discounts and offers |
| Convenience | Number of shopping stops |

Scoring weights dynamically adjust according to shopper preferences.

For example, prioritising savings increases the importance of cost, while prioritising convenience increases the importance of time and fewer shopping stops.

### Recommendation Categories

**Cheapest**

Minimises grocery basket expenditure while considering product availability and basket completeness.

**Best Value**

Balances grocery prices, travel expenses, shopping time and individual preferences.

**Convenient**

Prioritises shorter shopping journeys, fewer stops and greater convenience.

The system evaluates both single-store and two-store shopping plans and identifies incomplete baskets.

---

## System Architecture

```mermaid
flowchart TD
    A[Shopper] --> C[React and TypeScript Frontend]
    B[Seller] --> C

    C --> D[Node.js and Express Backend]
    C <--> E[Firebase Authentication and Firestore]
    C <--> F[Local Storage and Demo Data]

    D --> G[Google Gemini API]
    D --> H[Overpass API and OSRM]

    G --> I[Structured Grocery Extraction]
    I --> J[User Review and Product Matching]

    J --> K[Personalised Optimisation Engine]
    H --> K
    C --> K

    K --> L[Cheapest]
    K --> M[Best Value]
    K --> N[Convenient]

    L --> O[Explainable Shopping Plans]
    M --> O
    N --> O

    O --> P[Sustainability Estimates]
    O --> Q[Interactive Maps and Routes]
```

The architecture combines multimodal AI, deterministic optimisation, geospatial services and cloud data persistence.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript |
| Styling | Tailwind CSS |
| Build tooling | Vite |
| Backend | Node.js, Express.js |
| Artificial Intelligence | Google Gemini API |
| AI SDK | Google Gen AI SDK |
| AI Development | Google AI Studio |
| Database | Cloud Firestore |
| Authentication | Firebase Authentication |
| Mapping | OpenStreetMap, Leaflet |
| Supplier Discovery | Overpass API |
| Routing | OSRM |
| Voice Input | Web Speech API |
| Testing | Node.js Test Runner, TSX |
| Icons | Lucide React |
| Animations | Motion |

Google Maps Platform integration is optional and disabled by default.

---

## 🌱 Sustainability Impact

Sathiye Kade supports more sustainable grocery decisions through:

### Economic Sustainability

- Identifying affordable shopping alternatives
- Considering transportation expenses
- Supporting household purchasing decisions
- Improving visibility for small-scale sellers

### Environmental Sustainability

- Encouraging efficient shopping journeys
- Estimating travel distance and fuel consumption
- Comparing estimated carbon emissions
- Supporting local produce discovery
- Creating opportunities to reduce surplus produce waste

### Social Sustainability

- Supporting farmers and home gardeners
- Increasing visibility of neighbourhood businesses
- Providing multilingual accessibility
- Encouraging community participation

Environmental benefits are estimated or intended outcomes and have not yet been validated through a real-world pilot.

---

## Getting Started

### Prerequisites

- Node.js 22.13+ or a compatible newer version
- npm
- Git
- Gemini API key for live AI extraction
- Firebase project configuration for cloud functionality

A Google Maps API key is not required for the default mapping configuration.

### 1. Clone the Repository

```bash
git clone <repository-url>
cd <repository-folder>
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file using `.env.example`.

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

For macOS or Linux:

```bash
cp .env.example .env
```

Configure the following environment variables:

```env
GEMINI_API_KEY=your_gemini_api_key

ZERO_COST_DEMO_MODE=true

ENABLE_GOOGLE_MAPS=false
ENABLE_OSM_DISCOVERY=true
ENABLE_OSRM_ROUTING=true

RATE_LIMIT_EXTRACT_PER_MIN=5
RATE_LIMIT_DISCOVER_PER_MIN=5
RATE_LIMIT_ROUTES_PER_MIN=10

MAX_DAILY_GEMINI_REQUESTS=20
MAX_DAILY_OSM_DISCOVERY_REQUESTS=20
MAX_DAILY_OSRM_REQUESTS=30
```

Never commit API keys or `.env` files to the repository.

### 4. Start the Application

```bash
npm run dev
```

Open the application at:

```text
http://localhost:3000
```

### 5. Try Demo Mode

Select the Shopper or Shop Owner role and explore the demonstration workflows.

Demo mode uses local supplier records and approximate travel distances without requiring paid Google Maps services.

Live Gemini extraction requires a valid API key and access to the configured model.

External service usage remains subject to provider quotas, availability and pricing.

### 6. Enable External Routing (Optional)

To enable external OpenStreetMap discovery and OSRM road routing:

```env
ZERO_COST_DEMO_MODE=false
ENABLE_OSM_DISCOVERY=true
ENABLE_OSRM_ROUTING=true
ENABLE_GOOGLE_MAPS=false
```

External discovery and routing services are subject to their respective usage policies and availability.

---

## Project Structure

```text
sathiye-kade/
├── src/
│   ├── components/
│   ├── data/
│   │   └── mockData.ts
│   ├── services/
│   │   ├── firestoreService.ts
│   │   └── mapsClient.ts
│   ├── utils/
│   │   ├── productMatcher.ts
│   │   ├── kandyRecommendations.ts
│   │   ├── priceNormalization.ts
│   │   ├── sustainability.ts
│   │   └── csvPriceImporter.ts
│   ├── App.tsx
│   ├── firebase.ts
│   ├── main.tsx
│   └── types.ts
├── server/
│   ├── googleMapsService.ts
│   ├── osmRoutingService.ts
│   └── rateLimiter.ts
├── tests/
│   ├── unit/
│   └── integration/
├── server.ts
├── firestore.rules
├── firebase-blueprint.json
├── firebase-applet-config.json
├── .env.example
├── package.json
└── README.md
```

---

## Testing

The project includes automated unit and integration tests covering:

- Product price normalization
- Basket optimisation
- Complete-basket availability
- Supplier inclusion
- Sustainability calculations
- API input validation
- Rate limiting
- Routing fallbacks
- Firestore security-rule checks

### Run Automated Tests

```bash
npm test
```

### Run Type Checking

```bash
npm run lint
```

### Build the Application

```bash
npm run build
```

### Check Firestore Security Rules

```bash
npx eslint firestore.rules
```

---

## Responsible AI and Security

Sathiye Kade incorporates safeguards to improve reliability, transparency and responsible AI usage.

- Server-side API key management
- Structured AI response validation
- Mandatory review of extracted grocery information
- No fabrication of missing product prices
- Explicit identification of incomplete baskets
- Data provenance and demonstration labels
- Clearly labelled approximate travel distances
- Configurable API rate limits
- Daily API request budgets
- Firestore access-control rules
- Supplier verification restrictions
- Manual grocery entry when AI extraction is unavailable

Supplier-provided information does not constitute independent verification or food safety certification.

---

## Data Transparency

The application distinguishes between different information sources:

| Data Category | Description |
|---|---|
| Verified | Information marked as verified |
| Merchant-Reported | Information provided by sellers |
| Community-Reported | Information contributed by shoppers |
| Estimated | Calculated or approximate information |
| Demo Data | Information used for prototype demonstration |
| Missing | Information currently unavailable |

This distinction helps shoppers understand the reliability and limitations of available information.

---

## ⚠️ Current Limitations

Sathiye Kade is a functional hackathon prototype, not a production-ready grocery platform.

- Selected supplier records and baseline prices use demonstration data.
- Demand insights and selected dashboard statistics are simulated.
- Live AI extraction depends on Gemini API availability.
- Voice recognition depends on browser compatibility.
- External routing and supplier discovery depend on service availability.
- Demo-mode travel distances are approximate.
- Sustainability calculations are estimates.
- Supplier information requires further independent verification.
- Real-world savings and food waste reduction have not yet been measured.
- The current optimisation scope evaluates single-store and two-store plans.

---

## 🗺️ Future Roadmap

- Conduct a real-world pilot in Kandy.
- Expand verified supplier and product coverage.
- Partner with local farmers and home gardeners.
- Introduce harvest-date and freshness tracking.
- Enable surplus produce discovery.
- Generate demand insights from actual shopper activity.
- Improve adaptive preference learning with user consent.
- Strengthen supplier verification.
- Expand to other regions of Sri Lanka.
- Validate economic and environmental impact.

---

## 🎬 Demo Video

Watch our application demonstration:

[Watch Sathiye Kade Demo](YOUR_DEMO_VIDEO_URL)

The demonstration covers both shopper and seller workflows, highlighting personalised recommendations, Gemini-powered grocery extraction and inclusive local supplier participation.

---

## Team

**Team Bread Basket**

AI Kasthiram – DevFest Sri Lanka 2026

| Team Member | 
|---|
| D. A. Abeynayake | 
| S. V. Jayasinghe | 
| E.M.S.S.Ekanayake | 
| J. M. S. Y.S. R. Bandara | 

---

## AI Usage Disclosure

Google AI Studio and Gemini assisted application development, code generation, backend integration, debugging and interface refinement.

ChatGPT assisted research synthesis, system design, documentation, feature refinement and presentation preparation.

The application integrates Gemini for runtime grocery extraction, while recommendation scoring and sustainability calculations use deterministic algorithms.

AI-assisted development and prototype limitations are disclosed transparently.

---

## Acknowledgements

- Google AI Studio
- Google Gemini
- Firebase
- GDG Sri Lanka
- DevFest Sri Lanka 2026
- AI Kasthiram
- OpenStreetMap contributors
- OSRM and the open-source community

---

<div align="center">

### Sathiye Kade

**From backyard harvests to household baskets.**

**The cheapest isn't always the smartest.**

Personalised Shopping. Sustainable Choices.

</div>
