
# Sathiye Kade | සතියේ කඩේ | சத்தியே கடே

### Less guessing, more living.

**Personalised Shopping. Sustainable Choices.**

> The cheapest isn't always the smartest.

**Hackathon:** AI Kasthiram – DevFest Sri Lanka 2026  
**Team:** Bread Basket  
**Track:** Sustainability  
**Proposed Pilot Location:** Kandy, Sri Lanka

---

## Quick Links

| Resource | Link |
|---|---|
| Live Prototype | [Launch Sathiye Kade](https://ai.studio/apps/1516d5f3-fd62-4abb-a5bb-65b28466247b?fullscreenApplet=true) |
| Demo Video | [Watch Application Demonstration](https://youtube.com/shorts/u4-9tagz1_0?feature=share) |
| Source Code | [GitHub Repository](https://github.com/diluniAbhisheka/SathiyeKade-by-BreadBasket) |

**Access Note:** The hosted Google AI Studio prototype requires signing in with a Google account. Alternatively, the application can be run locally using the instructions below.

---

## Overview

Sathiye Kade is an AI-powered personalised grocery decision-support platform that optimises the entire shopping journey rather than simply identifying the cheapest products.

By considering individual budgets, shopping preferences, product availability, freshness, travel costs and convenience, the platform helps households make smarter grocery decisions.

Sathiye Kade connects supermarkets, neighbourhood kades, farmers and home gardeners with nearby households, creating a more inclusive and sustainable local food ecosystem.

Our vision is to help households save money and time, reduce unnecessary travel and food waste, and create economic opportunities for local suppliers.

---

## Getting Started – Run Locally

### Prerequisites

- Node.js 22.13+ or a compatible newer version
- npm
- Git
- Gemini API key for live AI extraction
- Firebase project configuration for cloud functionality

A Google Maps API key is not required for the default mapping configuration.

### Step 1: Clone the Repository

```bash
git clone https://github.com/diluniAbhisheka/SathiyeKade-by-BreadBasket.git
cd SathiyeKade-by-BreadBasket
```

### Step 2: Install Dependencies

Install dependencies using the committed package lockfile:

```bash
npm ci
```

Alternatively:

```bash
npm install
```

### Step 3: Configure Environment Variables

Create a `.env` file using the provided `.env.example`.

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

**macOS or Linux**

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

Retain the remaining settings provided in `.env.example`.

Obtain a Gemini API key from:

[Google AI Studio – API Keys](https://aistudio.google.com/apikey)

Never commit API keys or `.env` files to the repository.

### Step 4: Start the Application

```bash
npm run dev
```

Open the application in your browser:

**http://localhost:3000**

The terminal may display `http://0.0.0.0:3000`. This is the server binding address. Use `localhost:3000` in your browser.

Keep the terminal running while using the application.

### Step 5: Explore Demo Mode

Select either the Shopper or Shop Owner role to explore the demonstration workflows.

Demo mode uses local supplier records and approximate travel distances without requiring paid Google Maps services.

Live Gemini extraction requires a valid API key and access to the configured model.

Manual grocery entry and local catalogue matching remain available when AI extraction is unavailable.

External services remain subject to provider quotas, availability and pricing.

### Firebase Configuration

The repository includes:

- `firebase-applet-config.json`
- `firebase-blueprint.json`
- `firestore.rules`

For independent cloud deployment, configure your own Firebase project, enable the required authentication provider and configure Cloud Firestore with appropriate security rules.

Local demonstration workflows are available without requiring a fully configured independent cloud deployment.

### External Routing – Optional

To enable external OpenStreetMap discovery and OSRM road routing, update `.env`:

```env
ZERO_COST_DEMO_MODE=false
ENABLE_OSM_DISCOVERY=true
ENABLE_OSRM_ROUTING=true
ENABLE_GOOGLE_MAPS=false
```

Restart the development server after changing environment variables.

External discovery and routing services are subject to their respective usage policies and availability.

### Troubleshooting

If npm reports an `ERESOLVE` dependency conflict between Vite and esbuild, ensure that the esbuild version satisfies the installed Vite version's peer dependency requirements.

For Vite 8.4.2:

```bash
npm install -D esbuild@^0.28.2
npm install
```

If the browser displays `ERR_ADDRESS_INVALID`, open:

http://localhost:3000

Do not navigate to `http://0.0.0.0:3000`.

#### Voice Input & Microphone Permissions

- **Permission Prompt**: Sathiye Kade only requests microphone access when you tap **Start Voice Mic** inside the Multilingual Voice & Note Parser.
- **If Microphone Access Is Blocked**: Open **Browser Site Settings → Microphone → Allow** (via the lock/tune icon next to the address bar), refresh the page, and tap **Retry Microphone**.
- **Embedded Google AI Studio Preview**: Embedded preview iframes inside Google AI Studio may restrict microphone access regardless of browser settings. Open the app in a standalone browser tab/window to use voice input, or type/paste your Sinhala, Tamil, or English grocery list directly into the text box as a fallback.

---

## Demonstration Guide

### Shopper Workflow

1. Open Sathiye Kade and select the Shopper role.
2. Explore nearby suppliers, fresh arrivals and promotions.
3. Create a grocery basket using camera, voice or manual input.
4. Review and confirm extracted grocery items.
5. Compare individual product prices across vendors.
6. Select personal shopping priorities.
7. Generate Cheapest, Best Value and Convenient recommendations.
8. Review recommendation explanations and sustainability estimates.
9. Explore the recommended shopping route.
10. Submit post-visit community feedback.

### Seller Workflow

1. Select the Shop Owner role.
2. Register a supplier profile.
3. Configure collection location, opening hours and payment methods.
4. Explore the seller dashboard.
5. Publish fresh arrivals or promotional offers.
6. Update product prices.
7. Manage stock availability.
8. Explore demonstration demand insights.

---

## The Problem

Sri Lanka's grocery market is fragmented across supermarkets, neighbourhood kades, farmers and home growers.

Households struggle to find affordable, fresh groceries while balancing budgets, time, product availability and travel costs.

Finding the cheapest groceries does not necessarily result in the smartest shopping decision.

Key challenges include:

- Rising grocery expenses.
- Fragmented product and price information.
- Unnecessary shopping journeys and fuel expenses.
- Uncertainty about product availability and freshness.
- Parking difficulties and crowded stores.
- Limited visibility of relevant promotions.
- Lack of personalised shopping recommendations.

Meanwhile, farmers and home gardeners may have fresh or surplus produce but lack accessible digital channels to reach nearby consumers.

Perishable produce can remain unsold while households purchase similar products elsewhere.

Existing grocery platforms primarily focus on price comparison, delivery or established retailers, overlooking individual shopping priorities and small-scale producers.

---

## Research and Market Validation

Before developing the solution, we conducted a survey involving 130 grocery shoppers, primarily from Kandy and surrounding areas.

| Research Finding | Result |
|---|---:|
| Found the same item significantly cheaper at a nearby shop | 84% |
| Often or sometimes visit multiple shops during one shopping trip | 65% |
| Prefer recommendations balancing savings and travel time | 69% |
| Prefer the lowest basket price alone | 23% |
| Would definitely or probably use the platform weekly | 85% |
| Rated the proposed service very or extremely useful | 87% |
| Willing to upload receipts, directly or with incentives | 83% |

Percentages are based on respondents who answered each relevant question. The survey is indicative rather than nationally representative.

We also interviewed 10 neighbourhood shop owners, who expressed that the proposed platform would be useful for their businesses.

These findings support the need for personalised grocery decision-making and greater digital visibility for local retailers.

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

Even with identical grocery lists, these shoppers can receive different optimal recommendations based on their individual circumstances.

A cheaper grocery basket may require additional travel, fuel and time, making it less valuable for certain shoppers.

Our innovation lies in optimising the entire shopping journey rather than simply minimising grocery prices.

### What Makes Us Different

- Personalised whole-trip optimisation instead of conventional price comparison.
- Dynamic recommendation weights based on individual priorities.
- Multilingual grocery understanding powered by Gemini.
- Explainable shopping recommendations.
- Integration of economic and environmental considerations.
- Inclusion of supermarkets, kades, farmers and home gardeners.
- Opportunities to connect surplus local food supply with household demand.

---

## Key Features

### Shopper Experience

- Personalised shopping profiles and preferences.
- Hyperlocal vendor discovery.
- Fresh arrivals and promotional stories.
- Gemini-powered handwritten grocery list scanning.
- Printed receipt extraction.
- Voice-based and manual grocery entry.
- Multilingual grocery understanding.
- Intelligent product matching.
- Individual product price comparison.
- Single-store and two-store basket optimisation.
- Cheapest, Best Value and Convenient recommendations.
- Explainable shopping recommendations.
- Interactive maps and route guidance.
- Estimated travel costs, fuel consumption and CO2 emissions.
- Arrival confirmation and community feedback.
- English, Sinhala and Tamil interfaces.

### Seller Experience

The platform welcomes:

- Supermarkets.
- Neighbourhood kades.
- Local farmers.
- Home gardeners.

Sellers can:

- Register supplier profiles.
- Configure shop or collection locations.
- Set opening hours and payment methods.
- Provide parking capacity information.
- Monitor inventory and dashboard statistics.
- Publish fresh arrivals.
- Share promotional offers and live stories.
- Update product prices.
- Manage stock availability.
- Explore demand insights.

Existing promotional features can also be used to advertise safe near-expiry products and surplus produce.

Demand insights and selected dashboard statistics currently use demonstration data.

---

## Google AI Integration

### Google Gemini API

Gemini powers the application's multimodal grocery understanding capabilities.

The AI component processes:

- Handwritten shopping lists.
- Printed grocery receipts.
- English grocery inputs.
- Sinhala grocery inputs.
- Tamil grocery inputs.
- Transliterated local grocery terminology.

Gemini extracts structured information including:

- Product names.
- Quantities.
- Measurement units.
- Package sizes.
- Explicitly visible receipt prices.

The Express backend invokes Gemini through the Google Gen AI SDK using task-specific prompts and structured JSON responses.

Prompts instruct the model not to invent products or missing prices.

Server-side validation checks input formats, payload sizes and response structure.

Users review and correct extracted information before confirming their grocery baskets.

### Google AI Studio

Google AI Studio supported:

- Rapid application prototyping.
- Gemini API integration.
- User interface development.
- Backend implementation.
- Iterative application refinement.

### Google Antigravity

Google Antigravity supported AI-assisted software development, including:

- Feature implementation.
- Code generation and refinement.
- Debugging.
- Dependency resolution.
- Technical improvements.

### Firebase

Firebase supports authentication and cloud data persistence through:

- Firebase Authentication.
- Cloud Firestore.
- User profiles.
- Supplier records.
- Product prices and stock information.
- Community updates.

### Hybrid Intelligence

Sathiye Kade separates generative AI understanding from numerical decision-making.

1. Gemini interprets unstructured grocery inputs.
2. Structured response validation checks extracted information.
3. Users review and confirm extracted grocery items.
4. Product matching resolves normalized catalogue items.
5. Deterministic optimisation evaluates shopping alternatives.
6. Explainable recommendations communicate the reasoning.

This approach improves numerical consistency, transparency and control over AI-generated information.

---

## Personalised Recommendation Engine

The recommendation engine evaluates candidate shopping plans using multiple decision factors.

| Factor | Consideration |
|---|---|
| Basket Cost | Total grocery expenditure |
| Availability | Product stock and basket completeness |
| Travel Cost | Estimated transportation expenses |
| Time | Travel and shopping duration |
| Freshness | Available freshness information |
| Parking | Parking convenience |
| Crowds | Estimated shopping congestion |
| Payment | Accepted payment methods |
| Promotions | Available discounts and offers |
| Convenience | Number of shopping stops |
| Sustainability | Estimated environmental impact |

Scoring weights dynamically adjust according to individual shopper preferences.

Prioritising savings increases the importance of cost, while prioritising convenience increases the importance of time and fewer shopping stops.

### Recommendation Categories

#### Cheapest

Minimises grocery basket expenditure while considering product availability and basket completeness.

#### Best Value

Balances grocery prices, travel expenses, shopping time and individual preferences.

#### Convenient

Prioritises shorter shopping journeys, fewer stops and greater convenience.

The system evaluates single-store and two-store shopping plans and identifies incomplete baskets.

### Illustrative Personalisation Scenario

Consider two shoppers purchasing the same grocery basket.

| Shopping Option | Basket Saving | Additional Time |
|---|---:|---:|
| Shop A | LKR 900 | 35 minutes |
| Shop B | LKR 500 | 10 minutes |
| Shop C | LKR 200 | No additional time |

A budget-conscious student may prefer Shop A to maximise savings.

A time-constrained working parent may prefer Shop C because the additional savings from other stores do not justify the extra time and travel.

These figures are illustrative examples from the proposal, not measured prototype results.

The best recommendation depends on the individual, not simply the lowest displayed price.

---

## Sustainability Impact

Sathiye Kade makes sustainability personal by optimising everyday grocery decisions around individual household needs.

### Economic Sustainability

Personalised recommendations balance grocery prices, travel costs, shopping time and individual priorities.

This creates opportunities to:

- Reduce overall household shopping expenditure.
- Avoid savings that are outweighed by transportation costs.
- Improve inventory turnover through relevant promotions.
- Increase market access for neighbourhood retailers and local growers.
- Create additional income opportunities for small-scale producers.

### Environmental Sustainability

#### Reducing Unnecessary Travel

Personalised basket and journey optimisation helps shoppers avoid unnecessary trips and inefficient shopping journeys.

The intended impact pathway is:

**Smarter shopping recommendations → Fewer unnecessary journeys → Lower fuel consumption → Reduced CO2 emissions**

The prototype estimates travel distance, fuel consumption and associated emissions using configurable transport assumptions.

#### Reducing Food Waste

Supermarkets and kades can use existing promotional features to advertise discounted, safe near-expiry products.

Farmers and home gardeners can advertise fresh produce and surplus harvests to nearby households.

The intended impact pathway is:

**Local produce discovery and near-expiry discounts → Increased opportunities to sell food before spoilage → Reduced avoidable food waste**

Connecting local food supply with relevant household demand also creates economic opportunities for small-scale producers.

Automated expiry-date tracking and dedicated surplus inventory management remain future enhancements.

### Social Sustainability

- Inclusive participation of formal and informal retailers.
- Greater visibility for farmers and home gardeners.
- Multilingual accessibility.
- Personalised recommendations for different household circumstances.
- Community participation through shopping feedback.

### Sustainable Development Goals

| Sustainable Development Goal | Contribution |
|---|---|
| SDG 8 – Decent Work and Economic Growth | Greater market access and income opportunities for local suppliers |
| SDG 12 – Responsible Consumption and Production | Reduced avoidable food waste and improved resource utilisation |
| SDG 13 – Climate Action | More efficient shopping journeys and reduced transport-related emissions |

### Impact Measurement

A proposed Kandy-based neighbourhood pilot will compare personalised recommendations against conventional shopping practices and price-only recommendations.

| Impact Area | Measurement |
|---|---|
| Household Affordability | Total basket and transportation expenditure in LKR |
| Time Efficiency | Shopping and travel time in minutes |
| Travel Efficiency | Kilometres avoided |
| Fuel Consumption | Estimated litres of fuel saved |
| Carbon Emissions | Estimated kilograms of CO2 avoided |
| Food Waste | Kilograms of surplus and near-expiry food sold before spoilage |
| Local Economic Inclusion | Number of participating local suppliers |
| Supplier Performance | Sales and inventory turnover |
| Shopping Effectiveness | Basket completion rates |
| Adoption | Weekly repeat usage and recommendation satisfaction |

These are intended and measurable outcomes, not claims of impact already achieved.

---

## System Architecture

```mermaid
flowchart TD
    A[Shopper] --> C
    B[Seller] --> C

    subgraph Client[Client Application]
        C[React and TypeScript Frontend]
        J[User Review and Product Matching]
        K[Personalised Optimisation Engine]
        O[Explainable Shopping Plans]
        P[Sustainability Estimates]
        Q[Interactive Maps and Routes]

        C --> J
        J --> K
        C --> K
        K --> O
        O --> P
        O --> Q
    end

    subgraph Backend[Backend Services]
        D[Node.js and Express]
        I[Input and Response Validation]
        D <--> I
    end

    C <--> D
    C <--> E[Firebase Authentication and Firestore]
    C <--> F[Local Storage and Demo Data]

    I <--> G[Google Gemini API]
    D <--> H[Overpass API and OSRM]

    O --> L[Cheapest]
    O --> M[Best Value]
    O --> N[Convenient]
```

The architecture combines multimodal AI, deterministic client-side optimisation, geospatial services and cloud data persistence.

### Application Data Flow

1. Grocery images or text are submitted through the frontend.
2. The Express backend validates the request.
3. Gemini extracts structured grocery information.
4. The response is validated and returned to the frontend.
5. Users review and confirm extracted products.
6. Product matching connects grocery items to available catalogue records.
7. The optimisation engine evaluates available shopping plans.
8. Recommendations, explanations, maps and sustainability estimates are displayed.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript |
| Styling | Tailwind CSS |
| Build Tooling | Vite |
| Backend | Node.js, Express.js |
| Artificial Intelligence | Google Gemini API |
| AI SDK | Google Gen AI SDK |
| AI Development | Google AI Studio, Google Antigravity |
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

## Project Structure

```text
SathiyeKade-by-BreadBasket/
├── public/
├── src/
│   ├── components/
│   ├── data/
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
├── security_spec.md
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── vite.config.ts
├── tsconfig.json
└── README.md
```

---

## Testing

The project includes automated unit and integration tests covering:

- Product price normalization.
- Basket optimisation.
- Complete-basket availability.
- Supplier inclusion.
- Sustainability calculations.
- API input and response validation.
- Rate limiting.
- Routing fallbacks.
- Firestore security-rule checks.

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

### Start the Application

```bash
npm run dev
```

---

## Responsible AI and Security

Sathiye Kade incorporates safeguards to improve reliability, transparency and responsible AI usage.

### AI Reliability

- Structured AI response validation.
- User review of extracted grocery information.
- Instructions against fabricating missing product prices.
- Local catalogue matching.
- Explicit identification of incomplete baskets.
- Manual grocery entry when AI extraction is unavailable.

### Security

- Server-side API key management.
- Input and payload validation.
- Configurable API rate limits.
- Daily API request budgets.
- Firestore access-control rules.
- Supplier verification restrictions.

### Transparency

- Explainable recommendations.
- Data provenance labels.
- Clearly labelled demonstration information.
- Approximate route and sustainability estimates.

### Food Safety

Supplier-provided information does not constitute independent verification or food safety certification.

Near-expiry promotions should apply only to safe, in-date products that meet applicable food safety requirements.

Further supplier verification and food safety safeguards are required before wider deployment.

---

## Data Transparency

The application distinguishes between different information sources.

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

## Current Limitations

Sathiye Kade is a functional hackathon prototype, not a production-ready grocery platform.

- Selected supplier records and baseline prices use demonstration data.
- Demand insights and selected dashboard statistics are simulated.
- Live AI extraction depends on Gemini API availability.
- Voice recognition depends on browser compatibility.
- External routing and supplier discovery depend on service availability.
- Demo-mode travel distances are approximate.
- Sustainability calculations are estimates.
- Supplier information requires further independent verification.
- Automated expiry-date tracking is not currently implemented.
- Real-world savings and food waste reduction have not yet been measured.
- Current optimisation evaluates single-store and two-store shopping plans.
- The hosted Google AI Studio prototype requires Google account sign-in.

---

## Future Roadmap

### Phase 1 – Neighbourhood Pilot

- Conduct a real-world pilot in Kandy.
- Expand verified supplier and product coverage.
- Partner with neighbourhood kades, supermarkets, farmers and home gardeners.
- Collect real-world shopping feedback.
- Validate household savings and environmental impact.

### Phase 2 – Intelligent Local Food Ecosystem

- Introduce harvest-date and expiry-date tracking.
- Enable dedicated surplus produce discovery.
- Support near-expiry promotional recommendations.
- Generate demand insights from actual shopper activity.
- Improve adaptive preference learning with user consent.
- Strengthen supplier verification and data quality.

### Phase 3 – Expansion

- Expand to additional regions of Sri Lanka.
- Improve routing infrastructure and scalability.
- Strengthen retailer integrations.
- Expand multilingual accessibility.
- Validate long-term economic and environmental sustainability.

---

## Team

**Team Bread Basket**

AI Kasthiram – DevFest Sri Lanka 2026

| Team Member |
|---|
| D. A. Abeynayake |
| S. V. Jayasinghe |
| E. M. S. S. Ekanayake |
| J. M. S. Y. S. R. Bandara |

---

## AI Usage Disclosure

Google AI Studio, Gemini and Google Antigravity assisted application development, code generation, backend integration, debugging, dependency resolution and interface refinement.

ChatGPT assisted research synthesis, system design, documentation, feature refinement, submission preparation and presentation scripting.

The team directed the problem definition, solution design, personalisation requirements, sustainability objectives and user experience.

The application integrates Gemini for runtime grocery extraction, while recommendation scoring and sustainability calculations use deterministic algorithms.

AI-assisted development, demonstration data and prototype limitations are disclosed transparently.

---

## Acknowledgements

- Google AI Studio
- Google Gemini
- Google Antigravity
- Firebase
- GDG Sri Lanka
- DevFest Sri Lanka 2026
- AI Kasthiram
- OpenStreetMap contributors
- OSRM
- The open-source community
- Grocery survey participants
- Neighbourhood shop owners who contributed feedback

---

<div align="center">

## Sathiye Kade

**Less guessing, more living.**

*The cheapest isn't always the smartest.*

**Personalised Shopping. Sustainable Choices.**

</div>
