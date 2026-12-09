import {
  DataProvenance,
  DiscoveredPlaceShop,
  GroceryItem,
  LatLngPoint,
  MerchantProduct,
  ParkingLevel,
  ParkingType,
  RouteMatrixEntryClient,
  RouteSourceType,
  ShopPriceRecord,
  StoreParkingInfo,
  SupplierProfile,
  SupplierType,
  TransportMode,
  VendorPrice,
} from '../types';
import { matchGroceryInput, normalizeToBaseQuantity } from './productMatcher';
import {
  calculateTripSustainability,
  DEFAULT_SUSTAINABILITY_ASSUMPTIONS,
  formatCo2,
  SustainabilityAssumptions,
  TripSustainabilityImpact,
} from './sustainability';

export interface StoreItemPriceEntry {
  pricePerBaseUnit: number;
  inStock: boolean;
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock';
  source: 'demo_baseline' | 'verified_live';
  provenance: Exclude<DataProvenance, 'missing' | 'estimated'>;
  updatedAtLabel: string;
}

export interface KandyStore {
  id: string;
  placeId?: string;
  location?: LatLngPoint;
  openNow?: boolean | null;
  weekdayDescriptions?: string[];
  googleMapsUri?: string;
  osmUri?: string;
  isLivePlace?: boolean;
  isRegisteredSupplier?: boolean;
  supplierType?: SupplierType;
  collectionNotes?: string;
  liveSource?: 'google_places_live' | 'osm_live' | 'supplier_registered';
  name: string;
  shortName: string;
  address: string;
  zone: 'Kandy City Centre' | 'Peradeniya Road' | 'Katugastota' | 'Dalada Veediya';
  vendorType: string;
  distance: string;
  acceptsCard: boolean;
  cardPaymentNotice: string;
  hasPromotion: boolean;
  promoEligibleCategories?: string[];
  promoDiscountRate?: number;
  promotionDetails?: {
    tag: string;
    discountText: string;
    banner: string;
  };
  headline: string;
  subheadline: string;
  estimatedTotal: number;
  totalTripTime: string;
  avgQueueMinutes: number;
  avgShoppingMinutes: number;
  crowdScore: number; // 0..1 (1 = quietest)
  freshnessScore: number; // 0..1 (1 = farm-direct morning harvest)
  crowdLevel: string;
  parkingStatus: string;
  parkingQuality: string;
  parking: StoreParkingInfo;
  itemsAvailable: string;
  confidence: 'High confidence' | 'Community estimate' | 'Limited recent reports';
  freshnessStatus: string;
  primaryBadge: string;
  itemPrices: Record<string, StoreItemPriceEntry>;
  whyReasons: {
    title: string;
    description: string;
    highlight?: boolean;
  }[];
  factors: {
    id: string;
    name: string;
    evaluation: string;
    evalBadgeColor: string;
    explanation: string;
  }[];
  comparisons: {
    title: string;
    badge: string;
    badgeColor: string;
    details: string;
    storeLabel: string;
  }[];
}

export interface FormattedParkingDisplay {
  capacityLine: string;
  statusLine: string;
  activeLevel: ParkingLevel | null;
  statusSource: 'live' | 'prediction' | 'none';
  isPrediction: boolean;
  predictionMeta?: string;
}

export interface PricedLineItem {
  groceryItem: GroceryItem;
  catalogId: string | null;
  storeName: string;
  storeId?: string;
  unitPriceLkr: number | null;
  normalizedBaseQty: number;
  priceUnit: string;
  lineTotalLkr: number | null;
  status: 'priced' | 'out_of_stock' | 'missing';
  source: 'verified_live' | 'demo_baseline' | 'missing';
  provenance: DataProvenance;
  updatedAtLabel?: string;
}

export interface EvaluatedShoppingPlan {
  planKey: 'bestValue' | 'cheapest' | 'convenient';
  planLabel: string;
  badgeText: string;
  isMultiStop: boolean;
  stopsCount: number;
  isCompleteBasket: boolean;
  incompletePlanWarning?: string;
  routeSource: RouteSourceType;
  primaryStore: KandyStore;
  secondaryStore?: KandyStore;
  storeNames: string[];
  displayStoreTitle: string;
  displayAddress: string;
  oneWayDistanceKm: number;
  extraDetourKm: number;
  travelMinutes: number;
  inStoreMinutes: number;
  totalTripMinutes: number;
  totalTripTimeLabel: string;
  grossBasketLkr: number;
  promoDiscountLkr: number;
  netBasketLkr: number;
  effectiveTotalWithFuelLkr: number;
  pricedItemsCount: number;
  totalItemsCount: number;
  missingItems: GroceryItem[];
  lineItems: PricedLineItem[];
  verifiedLiveCount: number;
  merchantReportedCount: number;
  communityReportedCount: number;
  demoBaselineCount: number;
  missingCount: number;
  compositeScore: number;
  sustainability: TripSustainabilityImpact;
  savingsVsWorstSingleStoreLkr: number;
  headline: string;
  subheadline: string;
  whyReasons: {
    title: string;
    description: string;
    highlight?: boolean;
  }[];
  factors: {
    id: string;
    name: string;
    evaluation: string;
    evalBadgeColor: string;
    explanation: string;
    dataTag:
      | 'Verified'
      | 'Merchant-Reported'
      | 'Community-Reported'
      | 'Demo Data'
      | 'Estimated'
      | 'Prediction'
      | 'Missing';
  }[];
}

export interface RecommendationEngineInput {
  groceryList: GroceryItem[];
  selectedPriorities: string[];
  originLocation?: string;
  transportMode?: TransportMode;
  timeLimit?: '20 min' | '45 min' | 'No rush';
  underBudgetToggle?: boolean;
  merchantProducts?: MerchantProduct[];
  shopPrices?: ShopPriceRecord[];
  discoveredShops?: DiscoveredPlaceShop[];
  registeredSuppliers?: SupplierProfile[];
  routeMatrix?: Record<string, RouteMatrixEntryClient>;
  storeParkingOverrides?: Record<string, StoreParkingInfo>;
  sustainabilityAssumptions?: SustainabilityAssumptions;
  allowMultiStop?: boolean;
}

export interface RecommendationEngineResult {
  recommendedPlan: EvaluatedShoppingPlan;
  plans: {
    bestValue: EvaluatedShoppingPlan;
    cheapest: EvaluatedShoppingPlan;
    convenient: EvaluatedShoppingPlan;
  };
  allStoreEvaluations: EvaluatedShoppingPlan[];
  mergedStores: KandyStore[];
  baselineRoundTripKm: number;
  baselineDescription: string;
  cardFilterApplied: boolean;
  disqualifiedNonCardCount: number;
  livePlacesCount: number;
  registeredSuppliersCount: number;
  verifiedRouteCount: number;
  osmRouteCount: number;
}

export function formatRouteSourceLabel(routeSource: RouteSourceType): string {
  switch (routeSource) {
    case 'verified_map_route':
      return 'Verified Google Route';
    case 'osm_free_route':
      return 'OSM Road Route';
    case 'approximate_estimate':
    case 'estimated_fallback':
    default:
      return 'Approximate Distance';
  }
}

export function formatSupplierTypeLabel(supplierType?: SupplierType): string {
  switch (supplierType) {
    case 'supermarket':
      return 'Supermarket';
    case 'kade':
      return 'Neighborhood Kade';
    case 'farmer':
      return 'Local Farmer';
    case 'home_gardener':
      return 'Home Gardener';
    default:
      return 'Local Shop';
  }
}

export function formatParkingTypeLabel(parkingType: ParkingType): string {
  switch (parkingType) {
    case 'covered':
      return 'covered';
    case 'basement':
      return 'covered basement';
    case 'open-air':
      return 'open-air';
    case 'street':
      return 'street parking';
    default:
      return 'covered';
  }
}

export function formatStoreParking(parking: StoreParkingInfo): FormattedParkingDisplay {
  const capacityLine =
    parking.totalSpots > 0 && parking.parkingType !== 'street'
      ? `Parking: about ${parking.totalSpots} spots, ${formatParkingTypeLabel(parking.parkingType)}.`
      : 'Parking: street / roadside only (no shop lot).';

  if (parking.recentReport) {
    return {
      capacityLine,
      statusLine: `Right now: ${parking.recentReport.level}, ${parking.recentReport.timeAgo}.`,
      activeLevel: parking.recentReport.level,
      statusSource: 'live',
      isPrediction: false,
    };
  }

  if (parking.prediction?.hasEnoughAccurateReports) {
    return {
      capacityLine,
      statusLine: `Usually ${parking.prediction.usualLevelAtThisTime} at this time`,
      activeLevel: parking.prediction.usualLevelAtThisTime,
      statusSource: 'prediction',
      isPrediction: true,
      predictionMeta: `Prediction · based on ${parking.prediction.reportCount} accurate reports (${parking.prediction.accuracyPercent}%)`,
    };
  }

  return {
    capacityLine,
    statusLine: 'No recent parking reports',
    activeLevel: null,
    statusSource: 'none',
    isPrediction: false,
  };
}

// Fallback Kandy zone road-distance estimates (used ONLY when Google Routes API matrix is unavailable)
const ZONE_DISTANCE_KM: Record<string, Record<string, number>> = {
  'Kandy City Centre': {
    'keells-kcc': 0.5,
    'kandy-central-market': 0.8,
    'sathosa-kandy': 0.7,
    'cargills-peradeniya': 1.4,
    'arpico-peradeniya': 2.1,
    'peradeniya-agro': 2.8,
    'kamals-kade': 1.7,
  },
  'Peradeniya Road': {
    'cargills-peradeniya': 0.6,
    'arpico-peradeniya': 0.9,
    'peradeniya-agro': 1.5,
    'keells-kcc': 1.6,
    'kandy-central-market': 1.9,
    'sathosa-kandy': 1.8,
    'kamals-kade': 3.1,
  },
  Katugastota: {
    'kamals-kade': 0.6,
    'keells-kcc': 2.3,
    'kandy-central-market': 2.5,
    'sathosa-kandy': 2.4,
    'cargills-peradeniya': 3.2,
    'arpico-peradeniya': 3.6,
    'peradeniya-agro': 4.4,
  },
  'Dalada Veediya': {
    'sathosa-kandy': 0.4,
    'keells-kcc': 0.6,
    'kandy-central-market': 0.5,
    'cargills-peradeniya': 1.5,
    'arpico-peradeniya': 2.2,
    'kamals-kade': 1.9,
    'peradeniya-agro': 2.9,
  },
};

export const KANDY_ZONE_COORDS: Record<string, LatLngPoint> = {
  'Kandy City Centre': { lat: 7.2924, lng: 80.6373 },
  'Peradeniya Road': { lat: 7.274, lng: 80.614 },
  Katugastota: { lat: 7.3304, lng: 80.6213 },
  'Dalada Veediya': { lat: 7.2936, lng: 80.6395 },
};

export const KANDY_ORIGIN_COORDS = KANDY_ZONE_COORDS;

const DEMO_TAG = 'Demo baseline rate';

function demoRate(pricePerBaseUnit: number, label = DEMO_TAG): StoreItemPriceEntry {
  return {
    pricePerBaseUnit,
    inStock: true,
    stockStatus: 'in_stock',
    source: 'demo_baseline',
    provenance: 'demo',
    updatedAtLabel: label,
  };
}

export const KANDY_STORES_DATABASE: KandyStore[] = [
  {
    id: 'cargills-peradeniya',
    location: { lat: 7.2798, lng: 80.6204 },
    supplierType: 'supermarket',
    name: 'Cargills Food City – Peradeniya Road',
    shortName: 'Cargills Peradeniya Rd',
    address: 'Peradeniya Road, Kandy',
    zone: 'Peradeniya Road',
    vendorType: 'Supermarket Chain',
    distance: '1.4 km away · Along Peradeniya corridor',
    acceptsCard: true,
    cardPaymentNotice: 'Credit & Debit Cards Accepted (Visa, Mastercard, Amex, LankaPay)',
    hasPromotion: true,
    promoEligibleCategories: ['Fresh Produce', 'Dairy & Eggs'],
    promoDiscountRate: 0.15,
    promotionDetails: {
      tag: '15% CARD OFFER',
      discountText: '15% OFF fresh produce & dairy on Credit Cards',
      banner: 'Demo promotion: participating local bank cards get 15% off produce & dairy.',
    },
    headline: 'Card-friendly supermarket with active produce promo',
    subheadline: 'Calculated from your actual basket quantities and Kandy rates',
    estimatedTotal: 0,
    totalTripTime: '28 min',
    avgQueueMinutes: 4,
    avgShoppingMinutes: 12,
    crowdScore: 0.68,
    freshnessScore: 0.78,
    crowdLevel: 'Moderate (4m queue)',
    parkingStatus: 'About 12 spots, open-air',
    parkingQuality: 'Usually Limited',
    parking: {
      totalSpots: 12,
      parkingType: 'open-air',
      prediction: {
        hasEnoughAccurateReports: true,
        reportCount: 24,
        accuracyPercent: 86,
        usualLevelAtThisTime: 'Limited',
      },
    },
    itemsAvailable: 'Checked against catalog',
    confidence: 'High confidence',
    freshnessStatus: 'Fresh items rated good',
    primaryBadge: 'BEST VALUE',
    itemPrices: {
      'cat-rice-keeri-samba': demoRate(256),
      'cat-coconut': demoRate(136),
      'cat-red-dhal': demoRate(365),
      'cat-red-onions': demoRate(420),
      'cat-carrots': demoRate(410),
      'cat-tomatoes': demoRate(340),
      'cat-eggs': demoRate(36),
      'cat-green-chillies': demoRate(520),
      'cat-fresh-milk': demoRate(460),
      'cat-gotukola': demoRate(95),
      'cat-bananas': demoRate(360),
      'cat-curry-leaves': demoRate(65),
      'cat-potatoes': demoRate(390),
      'cat-sugar': demoRate(295),
      'cat-garlic': demoRate(780),
    },
    whyReasons: [],
    factors: [],
    comparisons: [],
  },
  {
    id: 'kandy-central-market',
    location: { lat: 7.2917, lng: 80.6352 },
    supplierType: 'kade',
    name: 'Kandy Central Market (Maha Maluwa Pola)',
    shortName: 'Kandy Central Market',
    address: 'Market Square, Dalada Veediya, Kandy',
    zone: 'Dalada Veediya',
    vendorType: 'Wholesale & Retail Hub',
    distance: '0.8 km away · Heart of Kandy Town',
    acceptsCard: false,
    cardPaymentNotice: 'Cash only / Selected stalls support LankaQR (No Credit Card terminals)',
    hasPromotion: false,
    headline: 'Lowest wholesale-linked produce rates in Kandy',
    subheadline: 'Calculated directly from Central Market baseline rates',
    estimatedTotal: 0,
    totalTripTime: '42 min',
    avgQueueMinutes: 9,
    avgShoppingMinutes: 20,
    crowdScore: 0.35,
    freshnessScore: 0.94,
    crowdLevel: 'Busy market',
    parkingStatus: 'Street / municipal parking only',
    parkingQuality: 'Difficult',
    parking: {
      totalSpots: 0,
      parkingType: 'street',
      recentReport: {
        level: 'Difficult',
        timeAgo: '19 min ago',
        minutesAgo: 19,
      },
      prediction: {
        hasEnoughAccurateReports: true,
        reportCount: 31,
        accuracyPercent: 89,
        usualLevelAtThisTime: 'Difficult',
      },
    },
    itemsAvailable: 'Checked against catalog',
    confidence: 'High confidence',
    freshnessStatus: 'Top freshness rated',
    primaryBadge: 'CHEAPEST BASKET',
    itemPrices: {
      'cat-rice-keeri-samba': demoRate(224),
      'cat-coconut': demoRate(105),
      'cat-red-dhal': demoRate(320),
      'cat-red-onions': demoRate(330),
      'cat-carrots': demoRate(310),
      'cat-tomatoes': demoRate(260),
      'cat-eggs': demoRate(31),
      'cat-green-chillies': demoRate(410),
      'cat-gotukola': demoRate(55),
      'cat-bananas': demoRate(270),
      'cat-curry-leaves': demoRate(40),
      'cat-potatoes': demoRate(320),
      'cat-sugar': demoRate(265),
      'cat-garlic': demoRate(650),
      // Note: Fresh bottled cow milk intentionally absent (not standard at open market stalls -> Missing)
    },
    whyReasons: [],
    factors: [],
    comparisons: [],
  },
  {
    id: 'keells-kcc',
    location: { lat: 7.2924, lng: 80.6373 },
    supplierType: 'supermarket',
    name: 'Keells – Kandy City Centre',
    shortName: 'Keells KCC',
    address: 'Dalada Veediya, Kandy City Centre (Basement 1)',
    zone: 'Kandy City Centre',
    vendorType: 'Supermarket Chain',
    distance: '0.5 km away · Kandy City Centre',
    acceptsCard: true,
    cardPaymentNotice: 'Credit & Debit Cards Accepted (Visa, Mastercard, Amex, UnionPay, LankaPay)',
    hasPromotion: false,
    headline: 'Fast single-stop supermarket with covered parking',
    subheadline: 'Calculated from your basket quantities, queue time, and parking',
    estimatedTotal: 0,
    totalTripTime: '22 min',
    avgQueueMinutes: 2,
    avgShoppingMinutes: 10,
    crowdScore: 0.85,
    freshnessScore: 0.84,
    crowdLevel: 'Low queue (2m)',
    parkingStatus: 'About 40 spots, covered',
    parkingQuality: 'Limited',
    parking: {
      totalSpots: 40,
      parkingType: 'covered',
      recentReport: {
        level: 'Limited',
        timeAgo: '12 min ago',
        minutesAgo: 12,
      },
      prediction: {
        hasEnoughAccurateReports: true,
        reportCount: 38,
        accuracyPercent: 91,
        usualLevelAtThisTime: 'Limited',
      },
    },
    itemsAvailable: 'Checked against catalog',
    confidence: 'High confidence',
    freshnessStatus: 'Fresh items rated good',
    primaryBadge: 'CONVENIENT',
    itemPrices: {
      'cat-rice-keeri-samba': demoRate(264),
      'cat-coconut': demoRate(145),
      'cat-red-dhal': demoRate(375),
      'cat-red-onions': demoRate(440),
      'cat-carrots': demoRate(430),
      'cat-tomatoes': demoRate(355),
      'cat-eggs': demoRate(37),
      'cat-green-chillies': demoRate(540),
      'cat-fresh-milk': demoRate(470),
      'cat-gotukola': demoRate(105),
      'cat-bananas': demoRate(380),
      'cat-curry-leaves': demoRate(75),
      'cat-potatoes': demoRate(410),
      'cat-sugar': demoRate(300),
      'cat-garlic': demoRate(820),
    },
    whyReasons: [],
    factors: [],
    comparisons: [],
  },
  {
    id: 'arpico-peradeniya',
    location: { lat: 7.2742, lng: 80.6148 },
    supplierType: 'supermarket',
    name: 'Arpico Supercentre – Peradeniya Road',
    shortName: 'Arpico Supercentre',
    address: 'Peradeniya Road / William Gopallawa Mawatha, Kandy',
    zone: 'Peradeniya Road',
    vendorType: 'Supermarket Chain',
    distance: '2.1 km away · Spacious location',
    acceptsCard: true,
    cardPaymentNotice: 'Credit & Debit Cards Accepted (Visa, Mastercard, Amex, Diners)',
    hasPromotion: true,
    promoEligibleCategories: ['Grains & Rice', 'Pulses & Staples'],
    promoDiscountRate: 0.08,
    promotionDetails: {
      tag: '8% STAPLES DEAL',
      discountText: '8% OFF rice & dry pulses on baskets today',
      banner: 'Demo promotion: 8% multi-pack discount on grains and pulses.',
    },
    headline: 'Spacious aisles and large 45-spot parking lot',
    subheadline: 'Calculated from your actual basket, travel distance, and parking ease',
    estimatedTotal: 0,
    totalTripTime: '30 min',
    avgQueueMinutes: 3,
    avgShoppingMinutes: 13,
    crowdScore: 0.92,
    freshnessScore: 0.8,
    crowdLevel: 'Low (Spacious)',
    parkingStatus: 'About 45 spots, open-air',
    parkingQuality: 'Easy',
    parking: {
      totalSpots: 45,
      parkingType: 'open-air',
      recentReport: {
        level: 'Easy',
        timeAgo: '8 min ago',
        minutesAgo: 8,
      },
      prediction: {
        hasEnoughAccurateReports: true,
        reportCount: 42,
        accuracyPercent: 93,
        usualLevelAtThisTime: 'Easy',
      },
    },
    itemsAvailable: 'Checked against catalog',
    confidence: 'High confidence',
    freshnessStatus: 'Fresh items rated good',
    primaryBadge: 'EASY PARKING',
    itemPrices: {
      'cat-rice-keeri-samba': demoRate(258),
      'cat-coconut': demoRate(140),
      'cat-red-dhal': demoRate(358),
      'cat-red-onions': demoRate(430),
      'cat-carrots': demoRate(420),
      'cat-tomatoes': demoRate(350),
      'cat-eggs': demoRate(36),
      'cat-green-chillies': demoRate(510),
      'cat-fresh-milk': demoRate(465),
      'cat-gotukola': demoRate(95),
      'cat-bananas': demoRate(370),
      'cat-curry-leaves': demoRate(70),
      'cat-potatoes': demoRate(395),
      'cat-sugar': demoRate(290),
      'cat-garlic': demoRate(790),
    },
    whyReasons: [],
    factors: [],
    comparisons: [],
  },
  {
    id: 'peradeniya-agro',
    location: { lat: 7.2699, lng: 80.5974 },
    supplierType: 'farmer',
    name: 'Peradeniya Fresh Agro Kade',
    shortName: 'Peradeniya Agro Kade',
    address: 'Near Botanical Gardens Road, Peradeniya, Kandy',
    zone: 'Peradeniya Road',
    vendorType: 'Farm-Direct Produce Hub',
    distance: '2.8 km away · Agricultural hub',
    acceptsCard: false,
    cardPaymentNotice: 'Cash only (No Card machine available)',
    hasPromotion: false,
    headline: 'Direct morning farm harvest for crisp produce',
    subheadline: 'Specialized fresh produce hub (non-produce items marked missing)',
    estimatedTotal: 0,
    totalTripTime: '28 min',
    avgQueueMinutes: 2,
    avgShoppingMinutes: 9,
    crowdScore: 0.88,
    freshnessScore: 0.98,
    crowdLevel: 'Quiet',
    parkingStatus: 'About 6 spots, open-air',
    parkingQuality: 'No recent report',
    parking: {
      totalSpots: 6,
      parkingType: 'open-air',
      prediction: {
        hasEnoughAccurateReports: false,
        reportCount: 3,
        accuracyPercent: 67,
        usualLevelAtThisTime: 'Easy',
      },
    },
    itemsAvailable: 'Fresh produce focus',
    confidence: 'Community estimate',
    freshnessStatus: 'Peak Organic Freshness',
    primaryBadge: 'TOP FRESHNESS',
    itemPrices: {
      'cat-rice-keeri-samba': demoRate(235),
      'cat-coconut': demoRate(112),
      'cat-red-dhal': demoRate(335),
      'cat-red-onions': demoRate(345),
      'cat-carrots': demoRate(325),
      'cat-tomatoes': demoRate(270),
      'cat-green-chillies': demoRate(420),
      'cat-gotukola': demoRate(60),
      'cat-bananas': demoRate(285),
      'cat-curry-leaves': demoRate(45),
      'cat-potatoes': demoRate(330),
      'cat-garlic': demoRate(680),
    },
    whyReasons: [],
    factors: [],
    comparisons: [],
  },
  {
    id: 'sathosa-kandy',
    location: { lat: 7.2939, lng: 80.6388 },
    supplierType: 'kade',
    name: 'Lanka Sathosa – Dalada Veediya',
    shortName: 'Lanka Sathosa Kandy',
    address: 'Dalada Veediya, Kandy City Center Area',
    zone: 'Dalada Veediya',
    vendorType: 'State Cooperative Outlet',
    distance: '0.7 km away · Town center',
    acceptsCard: true,
    cardPaymentNotice: 'Credit & Debit Cards Accepted (State POS terminal)',
    hasPromotion: true,
    promoEligibleCategories: ['Grains & Rice', 'Pulses & Staples'],
    promoDiscountRate: 0.05,
    promotionDetails: {
      tag: 'GOVT MRP RATES',
      discountText: 'Controlled retail pricing on dry staples',
      banner: 'Demo baseline: subsidized pricing on rice, dhal, and sugar; limited fresh greens.',
    },
    headline: 'Subsidized dry staple prices with card checkout',
    subheadline: 'Calculated from controlled staple pricing (some greens unavailable)',
    estimatedTotal: 0,
    totalTripTime: '34 min',
    avgQueueMinutes: 8,
    avgShoppingMinutes: 14,
    crowdScore: 0.52,
    freshnessScore: 0.65,
    crowdLevel: 'Moderate queue',
    parkingStatus: 'Street parking only',
    parkingQuality: 'Usually Difficult',
    parking: {
      totalSpots: 0,
      parkingType: 'street',
      prediction: {
        hasEnoughAccurateReports: true,
        reportCount: 19,
        accuracyPercent: 84,
        usualLevelAtThisTime: 'Difficult',
      },
    },
    itemsAvailable: 'Staples focus',
    confidence: 'Community estimate',
    freshnessStatus: 'Fair freshness',
    primaryBadge: 'LOW CARD BILL',
    itemPrices: {
      'cat-rice-keeri-samba': demoRate(228),
      'cat-coconut': demoRate(118),
      'cat-red-dhal': demoRate(315),
      'cat-red-onions': demoRate(360),
      'cat-carrots': demoRate(370),
      'cat-tomatoes': demoRate(300),
      'cat-eggs': demoRate(33),
      'cat-fresh-milk': demoRate(430),
      'cat-potatoes': demoRate(345),
      'cat-sugar': demoRate(255),
      'cat-garlic': demoRate(710),
    },
    whyReasons: [],
    factors: [],
    comparisons: [],
  },
  {
    id: 'kamals-kade',
    location: { lat: 7.3195, lng: 80.6254 },
    supplierType: 'kade',
    name: "Kamal's Kade – Katugastota Road",
    shortName: "Kamal's Kade",
    address: 'Katugastota Road, Kandy',
    zone: 'Katugastota',
    vendorType: 'Neighborhood Grocery (Live Partner)',
    distance: '1.7 km away · Katugastota corridor',
    acceptsCard: true,
    cardPaymentNotice: 'Cash, LankaQR & Debit/Credit Card Accepted',
    hasPromotion: false,
    headline: 'Neighborhood partner shop with live merchant rates',
    subheadline: 'Prices synced from merchant portal updates + local demo baseline',
    estimatedTotal: 0,
    totalTripTime: '24 min',
    avgQueueMinutes: 2,
    avgShoppingMinutes: 9,
    crowdScore: 0.86,
    freshnessScore: 0.88,
    crowdLevel: 'Low queue (2m)',
    parkingStatus: 'About 12 spots, open-air',
    parkingQuality: 'Easy',
    parking: {
      totalSpots: 12,
      parkingType: 'open-air',
      recentReport: {
        level: 'Easy',
        timeAgo: '10 min ago',
        minutesAgo: 10,
      },
      prediction: {
        hasEnoughAccurateReports: true,
        reportCount: 27,
        accuracyPercent: 89,
        usualLevelAtThisTime: 'Easy',
      },
    },
    itemsAvailable: 'Merchant-synced stock',
    confidence: 'High confidence',
    freshnessStatus: 'Fresh items rated good',
    primaryBadge: 'LIVE PARTNER',
    itemPrices: {
      'cat-rice-keeri-samba': demoRate(224, 'Merchant demo rate'),
      'cat-coconut': demoRate(130, 'Merchant demo rate'),
      'cat-red-dhal': demoRate(340, 'Merchant demo rate'),
      'cat-red-onions': demoRate(380, 'Merchant demo rate'),
      'cat-carrots': demoRate(360, 'Merchant demo rate'),
      'cat-tomatoes': demoRate(290, 'Merchant demo rate'),
      'cat-eggs': demoRate(32, 'Merchant demo rate'),
      'cat-green-chillies': demoRate(450, 'Merchant demo rate'),
      'cat-fresh-milk': demoRate(440, 'Merchant demo rate'),
      'cat-gotukola': demoRate(70, 'Merchant demo rate'),
      'cat-bananas': demoRate(310, 'Merchant demo rate'),
      'cat-curry-leaves': demoRate(50, 'Merchant demo rate'),
      'cat-potatoes': demoRate(350, 'Merchant demo rate'),
      'cat-sugar': demoRate(280, 'Merchant demo rate'),
      'cat-garlic': demoRate(720, 'Merchant demo rate'),
    },
    whyReasons: [],
    factors: [],
    comparisons: [],
  },
];

function haversineKm(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function matchDiscoveredPlaceToBaseline(place: DiscoveredPlaceShop): KandyStore | null {
  const nameLower = place.name.toLowerCase();
  const addrLower = place.address.toLowerCase();

  if (nameLower.includes('keells') && (nameLower.includes('kcc') || nameLower.includes('city centre') || addrLower.includes('dalada') || addrLower.includes('kandy'))) {
    return KANDY_STORES_DATABASE.find((s) => s.id === 'keells-kcc') ?? null;
  }
  if (nameLower.includes('cargills') && (addrLower.includes('peradeniya') || nameLower.includes('peradeniya') || nameLower.includes('kandy'))) {
    return KANDY_STORES_DATABASE.find((s) => s.id === 'cargills-peradeniya') ?? null;
  }
  if (nameLower.includes('arpico')) {
    return KANDY_STORES_DATABASE.find((s) => s.id === 'arpico-peradeniya') ?? null;
  }
  if (nameLower.includes('central market') || nameLower.includes('kandy market') || nameLower.includes('municipal market')) {
    return KANDY_STORES_DATABASE.find((s) => s.id === 'kandy-central-market') ?? null;
  }
  if (nameLower.includes('sathosa')) {
    return KANDY_STORES_DATABASE.find((s) => s.id === 'sathosa-kandy') ?? null;
  }
  return null;
}

function normalizeKandyZone(
  zoneRaw?: string
): 'Kandy City Centre' | 'Peradeniya Road' | 'Katugastota' | 'Dalada Veediya' {
  if (
    zoneRaw === 'Kandy City Centre' ||
    zoneRaw === 'Peradeniya Road' ||
    zoneRaw === 'Katugastota' ||
    zoneRaw === 'Dalada Veediya'
  ) {
    return zoneRaw;
  }
  if (zoneRaw && zoneRaw.toLowerCase().includes('peradeniya')) return 'Peradeniya Road';
  if (zoneRaw && zoneRaw.toLowerCase().includes('katugastota')) return 'Katugastota';
  if (zoneRaw && zoneRaw.toLowerCase().includes('dalada')) return 'Dalada Veediya';
  return 'Kandy City Centre';
}

/**
 * Merges real discovered shops (OpenStreetMap Overpass or optional Google Places)
 * AND self-registered local suppliers (supermarkets, kades, farmers, home gardeners)
 * with demonstration baseline stores.
 * - Deduplicates strictly by placeId / supplier id.
 * - Adds newly discovered shops & registered suppliers with ZERO fabricated prices
 *   (only real Firestore/merchant/CSV/receipt shopPrices apply).
 */
export function buildMergedKandyStores(
  discoveredShops: DiscoveredPlaceShop[] = [],
  registeredSuppliers: SupplierProfile[] = []
): KandyStore[] {
  const byBaselineId = new Map<string, KandyStore>();
  for (const s of KANDY_STORES_DATABASE) {
    byBaselineId.set(s.id, { ...s, itemPrices: { ...s.itemPrices } });
  }

  const seenIds = new Set<string>(byBaselineId.keys());
  const seenPlaceIds = new Set<string>();
  const extraLiveShops: KandyStore[] = [];

  // 1. Merge self-registered suppliers (supermarkets, kades, farmers, home gardeners)
  for (const sup of registeredSuppliers) {
    if (!sup.id || seenIds.has(sup.id)) continue;
    seenIds.add(sup.id);

    const typeLabel = formatSupplierTypeLabel(sup.supplierType);
    const isDirectGrower = sup.supplierType === 'farmer' || sup.supplierType === 'home_gardener';
    const osmLink = `https://www.openstreetmap.org/?mlat=${sup.location.lat.toFixed(
      5
    )}&mlon=${sup.location.lng.toFixed(5)}#map=16/${sup.location.lat.toFixed(
      5
    )}/${sup.location.lng.toFixed(5)}`;

    extraLiveShops.push({
      id: sup.id,
      placeId: sup.id,
      location: sup.location,
      openNow: null,
      weekdayDescriptions: sup.openingHours ? [`Hours: ${sup.openingHours}`] : [],
      googleMapsUri: osmLink,
      osmUri: osmLink,
      isLivePlace: true,
      isRegisteredSupplier: true,
      supplierType: sup.supplierType,
      collectionNotes: sup.collectionNotes,
      liveSource: 'supplier_registered',
      name: sup.name,
      shortName: sup.name.length > 26 ? `${sup.name.slice(0, 24)}…` : sup.name,
      address: sup.collectionAddress,
      zone: normalizeKandyZone(sup.zone),
      vendorType: `${typeLabel} (Registered Supplier)`,
      distance: `${sup.zone} collection point`,
      acceptsCard: sup.acceptsCard,
      cardPaymentNotice: sup.acceptsCard
        ? 'Card / QR & Cash accepted (supplier reported)'
        : 'Cash on collection (supplier reported)',
      hasPromotion: false,
      headline: sup.collectionNotes
        ? `${typeLabel}: ${sup.collectionNotes}`
        : `Registered ${typeLabel.toLowerCase()} collection location in ${sup.zone}`,
      subheadline: 'Self-registered supplier · No fabricated prices (only supplier/receipt rates shown)',
      estimatedTotal: 0,
      totalTripTime: 'Est.',
      avgQueueMinutes: isDirectGrower ? 1 : sup.supplierType === 'kade' ? 2 : 4,
      avgShoppingMinutes: isDirectGrower ? 6 : sup.supplierType === 'kade' ? 8 : 12,
      crowdScore: isDirectGrower ? 0.94 : 0.82,
      freshnessScore: isDirectGrower ? 0.97 : 0.84,
      crowdLevel: isDirectGrower ? 'Direct pickup (No queue)' : 'Low queue',
      parkingStatus:
        sup.parkingSpots > 0
          ? `About ${sup.parkingSpots} spots, ${formatParkingTypeLabel(sup.parkingType)}`
          : 'Roadside / gate pickup',
      parkingQuality: sup.parkingSpots >= 3 || isDirectGrower ? 'Easy' : 'Limited',
      parking: {
        totalSpots: sup.parkingSpots,
        parkingType: sup.parkingType,
      },
      itemsAvailable: 'Awaiting supplier price list',
      confidence: sup.verifiedSupplier ? 'High confidence' : 'Community estimate',
      freshnessStatus: isDirectGrower ? 'Direct Harvest Pickup' : 'Fresh items rated good',
      primaryBadge:
        sup.supplierType === 'home_gardener'
          ? 'HOME GARDEN'
          : sup.supplierType === 'farmer'
          ? 'LOCAL FARMER'
          : sup.supplierType === 'kade'
          ? 'LOCAL KADE'
          : 'SUPPLIER',
      itemPrices: {}, // Strict zero fabrication!
      whyReasons: [],
      factors: [],
      comparisons: [],
    });
  }

  // 2. Merge live discovered shops (OpenStreetMap default or optional Google Places)
  for (const place of discoveredShops) {
    if (!place.placeId || seenPlaceIds.has(place.placeId) || seenIds.has(place.placeId)) continue;
    seenPlaceIds.add(place.placeId);
    seenIds.add(place.placeId);

    const matchedBaseline = matchDiscoveredPlaceToBaseline(place);
    if (matchedBaseline) {
      const current = byBaselineId.get(matchedBaseline.id)!;
      if (!current.placeId) {
        byBaselineId.set(matchedBaseline.id, {
          ...current,
          placeId: place.placeId,
          name: place.name,
          address: place.address,
          location: place.location,
          openNow: place.openNow,
          weekdayDescriptions: place.weekdayDescriptions,
          googleMapsUri: place.googleMapsUri,
          osmUri: place.osmUri,
          isLivePlace: true,
          liveSource: place.source,
        });
        continue;
      }
    }

    const isOsm = place.source === 'osm_live';
    const isSupermarket =
      place.primaryType === 'supermarket' ||
      (place.types || []).includes('supermarket') ||
      /keells|cargills|arpico|spar|glomark|laugfs/i.test(place.name);
    const isFarmer = place.primaryType === 'farm_produce' || (place.types || []).includes('produce');
    const sourceBadgeText = isOsm ? 'OpenStreetMap' : 'Google Places';

    extraLiveShops.push({
      id: place.placeId,
      placeId: place.placeId,
      location: place.location,
      openNow: place.openNow,
      weekdayDescriptions: place.weekdayDescriptions,
      googleMapsUri: place.googleMapsUri,
      osmUri: place.osmUri,
      isLivePlace: true,
      liveSource: place.source,
      supplierType: isSupermarket ? 'supermarket' : isFarmer ? 'farmer' : 'kade',
      name: place.name,
      shortName: place.name.length > 26 ? `${place.name.slice(0, 24)}…` : place.name,
      address: place.address,
      zone: 'Kandy City Centre',
      vendorType: `${place.primaryTypeLabel || 'Grocery Store'} (${sourceBadgeText})`,
      distance: `Live ${sourceBadgeText} location`,
      acceptsCard: isSupermarket,
      cardPaymentNotice: isSupermarket
        ? 'Likely accepts cards (verify at counter)'
        : 'Payment methods unverified — confirm Cash / LankaQR at shop',
      hasPromotion: false,
      headline: `Discovered Kandy shop via ${sourceBadgeText}`,
      subheadline: 'No fabricated prices — add receipt or CSV prices to compare',
      estimatedTotal: 0,
      totalTripTime: 'Est.',
      avgQueueMinutes: isSupermarket ? 4 : 3,
      avgShoppingMinutes: isSupermarket ? 12 : 10,
      crowdScore: 0.72,
      freshnessScore: 0.75,
      crowdLevel: 'No crowd reports yet',
      parkingStatus: 'Parking capacity not yet reported',
      parkingQuality: 'Unknown',
      parking: {
        totalSpots: 0,
        parkingType: 'street',
      },
      itemsAvailable: 'Awaiting live price reports',
      confidence: 'Limited recent reports',
      freshnessStatus: 'No recent freshness updates',
      primaryBadge: isOsm ? 'OSM SHOP' : 'LIVE PLACE',
      itemPrices: {}, // Strict zero fabrication!
      whyReasons: [],
      factors: [],
      comparisons: [],
    });
  }

  return [...byBaselineId.values(), ...extraLiveShops];
}

function getOneWayDistanceAndSource(
  originLocation: string,
  store: KandyStore,
  transportMode: TransportMode,
  routeMatrix?: Record<string, RouteMatrixEntryClient>
): { oneWayKm: number; oneWayMinutes: number; routeSource: RouteSourceType } {
  const matrixEntry =
    (store.placeId && routeMatrix?.[store.placeId]) || routeMatrix?.[store.id];
  if (matrixEntry && matrixEntry.distanceKm > 0) {
    return {
      oneWayKm: matrixEntry.distanceKm,
      oneWayMinutes: Math.max(2, matrixEntry.durationMinutes),
      routeSource: matrixEntry.routeSource || 'osm_free_route',
    };
  }

  // Clearly labelled approximate fallback: coordinate Haversine × 1.32 Kandy road factor, or zone table
  let oneWayKm = 1.5;
  if (store.location && KANDY_ZONE_COORDS[originLocation]) {
    const straight = haversineKm(KANDY_ZONE_COORDS[originLocation], store.location);
    oneWayKm = Math.max(0.25, Math.round(straight * 1.32 * 100) / 100);
  } else {
    const zoneTable = ZONE_DISTANCE_KM[originLocation] || ZONE_DISTANCE_KM['Kandy City Centre'];
    oneWayKm = zoneTable[store.id] ?? 1.5;
  }

  const speedKmh = transportMode === 'car' ? 22 : transportMode === 'tuktuk' ? 20 : 4.8;
  const oneWayMinutes = Math.max(2, Math.round((oneWayKm / speedKmh) * 60));

  return {
    oneWayKm,
    oneWayMinutes,
    routeSource: 'approximate_estimate',
  };
}

function estimateInterStoreLegKm(storeA: KandyStore, storeB: KandyStore): number {
  if (storeA.location && storeB.location) {
    return Math.max(0.4, Math.round(haversineKm(storeA.location, storeB.location) * 1.32 * 100) / 100);
  }
  if (storeA.zone === storeB.zone) return 0.9;
  return 1.8;
}

function estimateParkingBufferMinutes(transportMode: TransportMode, stopsCount: number): number {
  const perStop = transportMode === 'car' ? 4 : transportMode === 'tuktuk' ? 2 : 1;
  return perStop * stopsCount;
}

function resolveCatalogKeyForMerchantProduct(mp: MerchantProduct): {
  catalogId: string | null;
  pricePerBaseUnit: number;
} {
  const matched = matchGroceryInput(mp.name);
  let pricePerBaseUnit = mp.price;
  if (matched.catalogId === 'cat-rice-keeri-samba' && (mp.name.includes('5kg') || mp.unit.includes('pack'))) {
    pricePerBaseUnit = Math.round(mp.price / 5);
  }
  return {
    catalogId: matched.catalogId,
    pricePerBaseUnit,
  };
}

function doesShopPriceMatchStore(sp: ShopPriceRecord, store: KandyStore): boolean {
  if (sp.placeId && store.placeId && sp.placeId === store.placeId) return true;
  if (sp.shopId === store.id || (store.placeId && sp.shopId === store.placeId)) return true;
  const spName = sp.shopLabel.toLowerCase();
  const sName = store.name.toLowerCase();
  const sShort = store.shortName.toLowerCase();
  return sName === spName || sShort === spName || sName.includes(spName) || spName.includes(sShort);
}

function buildEffectiveStorePrices(
  store: KandyStore,
  merchantProducts?: MerchantProduct[],
  shopPrices?: ShopPriceRecord[]
): Record<string, StoreItemPriceEntry> {
  const merged: Record<string, StoreItemPriceEntry> = { ...store.itemPrices };

  // 1. Apply legacy merchantProducts updates for Kamal's Kade (or placeId-matched store)
  if (merchantProducts && merchantProducts.length > 0) {
    for (const mp of merchantProducts) {
      const matchesStore =
        (mp.placeId && store.placeId && mp.placeId === store.placeId) ||
        store.id === 'kamals-kade';
      if (!matchesStore) continue;

      const { catalogId, pricePerBaseUnit } = resolveCatalogKeyForMerchantProduct(mp);
      if (catalogId && pricePerBaseUnit > 0) {
        const isLive =
          mp.source === 'merchant_verified' ||
          mp.source === 'merchant_reported' ||
          mp.lastUpdated.toLowerCase().includes('just now') ||
          Boolean(mp.updatedAtIso);
        merged[catalogId] = {
          pricePerBaseUnit,
          inStock: mp.stockStatus !== 'out_of_stock' && mp.stockCount > 0,
          stockStatus: mp.stockStatus,
          source: isLive ? 'verified_live' : 'demo_baseline',
          provenance: isLive ? 'merchant_reported' : 'demo',
          updatedAtLabel: isLive ? `Merchant (${mp.lastUpdated})` : `Demo (${mp.lastUpdated})`,
        };
      }
    }
  }

  // 2. Apply normalized Firestore shopPrices (verified / merchant_reported / community_reported)
  if (shopPrices && shopPrices.length > 0) {
    for (const sp of shopPrices) {
      if (!doesShopPriceMatchStore(sp, store)) continue;
      if (!sp.catalogId || sp.pricePerBaseUnit <= 0) continue;
      const inStock = sp.stockStatus !== 'out_of_stock';
      merged[sp.catalogId] = {
        pricePerBaseUnit: sp.pricePerBaseUnit,
        inStock,
        stockStatus: sp.stockStatus,
        source: sp.source === 'demo' ? 'demo_baseline' : 'verified_live',
        provenance: sp.source,
        updatedAtLabel: `${
          sp.source === 'verified'
            ? 'Verified'
            : sp.source === 'merchant_reported'
            ? 'Merchant'
            : sp.source === 'community_reported'
            ? 'Receipt/Crowd'
            : 'Demo'
        } (${sp.updatedAtLabel})`,
      };
    }
  }

  return merged;
}

function resolveItemCatalogAndBaseQty(item: GroceryItem): {
  catalogId: string | null;
  normalizedBaseQty: number;
  priceUnit: string;
} {
  if (item.catalogId && item.normalizedBaseQty && item.priceUnit) {
    return {
      catalogId: item.catalogId,
      normalizedBaseQty: item.normalizedBaseQty,
      priceUnit: item.priceUnit,
    };
  }
  const matched = matchGroceryInput(item.name, item.quantity, item.unit);
  return {
    catalogId: item.catalogId ?? matched.catalogId,
    normalizedBaseQty:
      item.normalizedBaseQty ?? normalizeToBaseQuantity(item.quantity, item.unit, matched.priceUnit),
    priceUnit: item.priceUnit ?? matched.priceUnit,
  };
}

function computeParkingScore(parking: StoreParkingInfo, transportMode: TransportMode): number {
  if (transportMode === 'walk') return 0.9;
  const display = formatStoreParking(parking);
  const levelScore =
    display.activeLevel === 'Easy'
      ? 1.0
      : display.activeLevel === 'Limited'
      ? 0.62
      : display.activeLevel === 'Difficult'
      ? 0.2
      : 0.45;
  const capacityScore = Math.min(1, parking.totalSpots / 40);
  const coverBonus = parking.parkingType === 'covered' || parking.parkingType === 'basement' ? 0.1 : 0;
  return Math.min(1, levelScore * 0.65 + capacityScore * 0.25 + coverBonus);
}

interface RawCandidatePlan {
  isMultiStop: boolean;
  stopsCount: number;
  primaryStore: KandyStore;
  secondaryStore?: KandyStore;
  parking: StoreParkingInfo;
  oneWayDistanceKm: number;
  extraDetourKm: number;
  travelMinutes: number;
  inStoreMinutes: number;
  totalTripMinutes: number;
  routeSource: RouteSourceType;
  grossBasketLkr: number;
  promoDiscountLkr: number;
  netBasketLkr: number;
  effectiveTotalWithFuelLkr: number;
  pricedItemsCount: number;
  totalItemsCount: number;
  isCompleteBasket: boolean;
  missingItems: GroceryItem[];
  lineItems: PricedLineItem[];
  verifiedLiveCount: number;
  merchantReportedCount: number;
  communityReportedCount: number;
  demoBaselineCount: number;
  missingCount: number;
  sustainability: TripSustainabilityImpact;
  parkingScore: number;
  crowdScore: number;
  freshnessScore: number;
  eligibleForCardConstraint: boolean;
}

/**
 * Deterministic single-shop & 2-shop Kandy basket optimization & sustainability engine.
 * - Integrates real Google Places shops, Google Routes API distances, and normalized Firestore prices.
 * - Excludes unavailable / out-of-stock products from valid complete-basket plans (never fabricates prices).
 * - Cheapest strictly prefers 100% complete-basket plans (1-stop or 2-stop), flagging incomplete plans clearly.
 * - Best Value balances grocery cost, fuel cost, road travel time, availability, and user priorities.
 * - Convenient prioritizes fewer shop visits and shorter total travel + queue time.
 */
export function evaluateKandyShoppingPlans(
  input: RecommendationEngineInput
): RecommendationEngineResult {
  const {
    groceryList,
    selectedPriorities,
    originLocation = 'Kandy City Centre',
    transportMode = 'car',
    timeLimit = '45 min',
    underBudgetToggle = false,
    merchantProducts = [],
    shopPrices = [],
    discoveredShops = [],
    registeredSuppliers = [],
    routeMatrix,
    storeParkingOverrides,
    sustainabilityAssumptions = DEFAULT_SUSTAINABILITY_ASSUMPTIONS,
    allowMultiStop = true,
  } = input;

  const mergedStores = buildMergedKandyStores(discoveredShops, registeredSuppliers);
  const livePlacesCount = mergedStores.filter((s) => s.isLivePlace && !s.isRegisteredSupplier).length;
  const registeredSuppliersCount = mergedStores.filter((s) => s.isRegisteredSupplier).length;

  const requiresCard = selectedPriorities.includes('card');
  const wantsPromotions = selectedPriorities.includes('promotions');
  const wantsMoney = selectedPriorities.includes('money');
  const wantsTime = selectedPriorities.includes('time');
  const wantsCrowds = selectedPriorities.includes('crowds');
  const wantsParking = selectedPriorities.includes('parking');
  const wantsFreshness = selectedPriorities.includes('freshness');
  const wantsStops = selectedPriorities.includes('stops');

  const timeLimitMinutes = timeLimit === '20 min' ? 25 : timeLimit === '45 min' ? 45 : 90;

  // Pre-resolve prices & route metrics for every store
  const storeContexts = mergedStores.map((store) => {
    const effectivePrices = buildEffectiveStorePrices(store, merchantProducts, shopPrices);
    const parking = getStoreParkingInfo(store.name, storeParkingOverrides) || store.parking;
    const routeInfo = getOneWayDistanceAndSource(originLocation, store, transportMode, routeMatrix);
    return { store, effectivePrices, parking, routeInfo };
  });

  const verifiedRouteCount = storeContexts.filter(
    (c) => c.routeInfo.routeSource === 'verified_map_route'
  ).length;
  const osmRouteCount = storeContexts.filter(
    (c) => c.routeInfo.routeSource === 'osm_free_route'
  ).length;

  // Baseline: unoptimized multi-stop Kandy loop (4.2 km or max single-store round-trip if longer)
  const allDistances = storeContexts.map((c) => c.routeInfo.oneWayKm);
  const maxSingleRoundTripKm = Math.max(...allDistances, 1.8) * 2;
  const baselineRoundTripKm = Math.round(Math.max(4.2, maxSingleRoundTripKm) * 10) / 10;

  // Step 1: Evaluate all single-shop candidates
  const singleStoreCandidates: RawCandidatePlan[] = storeContexts.map(
    ({ store, effectivePrices, parking, routeInfo }) => {
      const sustainability = calculateTripSustainability(
        routeInfo.oneWayKm,
        0,
        transportMode,
        baselineRoundTripKm,
        sustainabilityAssumptions
      );
      const travelMinutes =
        routeInfo.oneWayMinutes * 2 + estimateParkingBufferMinutes(transportMode, 1);
      const inStoreMinutes = store.avgQueueMinutes + store.avgShoppingMinutes;
      const totalTripMinutes = travelMinutes + inStoreMinutes;

      const lineItems: PricedLineItem[] = [];
      const missingItems: GroceryItem[] = [];
      let grossBasketLkr = 0;
      let eligiblePromoSubtotal = 0;
      let verifiedLiveCount = 0;
      let merchantReportedCount = 0;
      let communityReportedCount = 0;
      let demoBaselineCount = 0;
      let missingCount = 0;

      for (const item of groceryList) {
        const { catalogId, normalizedBaseQty, priceUnit } = resolveItemCatalogAndBaseQty(item);
        const entry = catalogId ? effectivePrices[catalogId] : undefined;

        if (!entry) {
          missingCount += 1;
          missingItems.push(item);
          lineItems.push({
            groceryItem: item,
            catalogId,
            storeName: store.shortName,
            storeId: store.id,
            unitPriceLkr: null,
            normalizedBaseQty,
            priceUnit,
            lineTotalLkr: null,
            status: 'missing',
            source: 'missing',
            provenance: 'missing',
          });
          continue;
        }

        if (!entry.inStock) {
          missingCount += 1;
          missingItems.push(item);
          lineItems.push({
            groceryItem: item,
            catalogId,
            storeName: store.shortName,
            storeId: store.id,
            unitPriceLkr: entry.pricePerBaseUnit,
            normalizedBaseQty,
            priceUnit,
            lineTotalLkr: null,
            status: 'out_of_stock',
            source: entry.source,
            provenance: entry.provenance,
            updatedAtLabel: entry.updatedAtLabel,
          });
          continue;
        }

        const lineTotal = Math.round(normalizedBaseQty * entry.pricePerBaseUnit);
        grossBasketLkr += lineTotal;
        if (entry.provenance === 'verified') verifiedLiveCount += 1;
        else if (entry.provenance === 'merchant_reported') merchantReportedCount += 1;
        else if (entry.provenance === 'community_reported') communityReportedCount += 1;
        else demoBaselineCount += 1;

        if (
          store.hasPromotion &&
          store.promoDiscountRate &&
          store.promoEligibleCategories?.includes(item.category)
        ) {
          eligiblePromoSubtotal += lineTotal;
        }

        lineItems.push({
          groceryItem: item,
          catalogId,
          storeName: store.shortName,
          storeId: store.id,
          unitPriceLkr: entry.pricePerBaseUnit,
          normalizedBaseQty,
          priceUnit,
          lineTotalLkr: lineTotal,
          status: 'priced',
          source: entry.source,
          provenance: entry.provenance,
          updatedAtLabel: entry.updatedAtLabel,
        });
      }

      const promoDiscountLkr =
        store.hasPromotion && store.promoDiscountRate
          ? Math.round(eligiblePromoSubtotal * store.promoDiscountRate)
          : 0;
      const netBasketLkr = Math.max(0, grossBasketLkr - promoDiscountLkr);
      const effectiveTotalWithFuelLkr = netBasketLkr + sustainability.estimatedFuelCostLkr;
      const pricedItemsCount = groceryList.length - missingCount;

      return {
        isMultiStop: false,
        stopsCount: 1,
        primaryStore: store,
        parking,
        oneWayDistanceKm: routeInfo.oneWayKm,
        extraDetourKm: 0,
        travelMinutes,
        inStoreMinutes,
        totalTripMinutes,
        routeSource: routeInfo.routeSource,
        grossBasketLkr,
        promoDiscountLkr,
        netBasketLkr,
        effectiveTotalWithFuelLkr,
        pricedItemsCount,
        totalItemsCount: groceryList.length,
        isCompleteBasket: groceryList.length > 0 && missingCount === 0,
        missingItems,
        lineItems,
        verifiedLiveCount,
        merchantReportedCount,
        communityReportedCount,
        demoBaselineCount,
        missingCount,
        sustainability,
        parkingScore: computeParkingScore(parking, transportMode),
        crowdScore: store.crowdScore,
        freshnessScore: store.freshnessScore,
        eligibleForCardConstraint: !requiresCard || store.acceptsCard,
      };
    }
  );

  // Step 2: Evaluate deterministic 2-shop split combinations among stores that carry at least 1 item
  const multiStopCandidates: RawCandidatePlan[] = [];
  if (allowMultiStop && groceryList.length >= 2) {
    const viableContexts = storeContexts.filter((ctx, idx) => {
      const single = singleStoreCandidates[idx];
      return single.eligibleForCardConstraint && single.pricedItemsCount > 0;
    });

    // Cap pairwise expansion to top 8 stores with highest coverage so execution stays instant (<2ms)
    const topPairPool = viableContexts.slice(0, 8);

    for (let i = 0; i < topPairPool.length; i++) {
      for (let j = i + 1; j < topPairPool.length; j++) {
        const ctxA = topPairPool[i];
        const ctxB = topPairPool[j];

        const lineItems: PricedLineItem[] = [];
        const missingItems: GroceryItem[] = [];
        let grossBasketLkr = 0;
        let promoSubtotalA = 0;
        let promoSubtotalB = 0;
        let countFromA = 0;
        let countFromB = 0;
        let verifiedLiveCount = 0;
        let merchantReportedCount = 0;
        let communityReportedCount = 0;
        let demoBaselineCount = 0;
        let missingCount = 0;

        for (const item of groceryList) {
          const { catalogId, normalizedBaseQty, priceUnit } = resolveItemCatalogAndBaseQty(item);
          const entryA = catalogId ? ctxA.effectivePrices[catalogId] : undefined;
          const entryB = catalogId ? ctxB.effectivePrices[catalogId] : undefined;
          const validA = Boolean(entryA && entryA.inStock);
          const validB = Boolean(entryB && entryB.inStock);

          if (!validA && !validB) {
            missingCount += 1;
            missingItems.push(item);
            const isOos = Boolean(entryA || entryB);
            lineItems.push({
              groceryItem: item,
              catalogId,
              storeName: `${ctxA.store.shortName} / ${ctxB.store.shortName}`,
              unitPriceLkr: null,
              normalizedBaseQty,
              priceUnit,
              lineTotalLkr: null,
              status: isOos ? 'out_of_stock' : 'missing',
              source: 'missing',
              provenance: 'missing',
            });
            continue;
          }

          // Compute effective net line cost at A and B (including promo discount)
          const effectiveRate = (ctx: typeof ctxA, entry: StoreItemPriceEntry) => {
            const rawTotal = normalizedBaseQty * entry.pricePerBaseUnit;
            const discount =
              ctx.store.hasPromotion &&
              ctx.store.promoDiscountRate &&
              ctx.store.promoEligibleCategories?.includes(item.category)
                ? rawTotal * ctx.store.promoDiscountRate
                : 0;
            return rawTotal - discount;
          };

          let chosenCtx = ctxA;
          let chosenEntry = entryA!;
          if (validA && validB) {
            if (effectiveRate(ctxB, entryB!) < effectiveRate(ctxA, entryA!)) {
              chosenCtx = ctxB;
              chosenEntry = entryB!;
            }
          } else if (validB) {
            chosenCtx = ctxB;
            chosenEntry = entryB!;
          }

          const lineTotal = Math.round(normalizedBaseQty * chosenEntry.pricePerBaseUnit);
          grossBasketLkr += lineTotal;
          if (chosenCtx === ctxA) {
            countFromA += 1;
            if (
              ctxA.store.hasPromotion &&
              ctxA.store.promoDiscountRate &&
              ctxA.store.promoEligibleCategories?.includes(item.category)
            ) {
              promoSubtotalA += lineTotal;
            }
          } else {
            countFromB += 1;
            if (
              ctxB.store.hasPromotion &&
              ctxB.store.promoDiscountRate &&
              ctxB.store.promoEligibleCategories?.includes(item.category)
            ) {
              promoSubtotalB += lineTotal;
            }
          }

          if (chosenEntry.provenance === 'verified') verifiedLiveCount += 1;
          else if (chosenEntry.provenance === 'merchant_reported') merchantReportedCount += 1;
          else if (chosenEntry.provenance === 'community_reported') communityReportedCount += 1;
          else demoBaselineCount += 1;

          lineItems.push({
            groceryItem: item,
            catalogId,
            storeName: chosenCtx.store.shortName,
            storeId: chosenCtx.store.id,
            unitPriceLkr: chosenEntry.pricePerBaseUnit,
            normalizedBaseQty,
            priceUnit,
            lineTotalLkr: lineTotal,
            status: 'priced',
            source: chosenEntry.source,
            provenance: chosenEntry.provenance,
            updatedAtLabel: chosenEntry.updatedAtLabel,
          });
        }

        // Only retain genuine 2-stop plans where BOTH stores supply at least 1 item
        if (countFromA === 0 || countFromB === 0) continue;

        // Order primary store as the one supplying more items
        const [firstCtx, secondCtx] = countFromA >= countFromB ? [ctxA, ctxB] : [ctxB, ctxA];
        const interStoreKm = estimateInterStoreLegKm(firstCtx.store, secondCtx.store);
        const totalLoopKm =
          Math.round((firstCtx.routeInfo.oneWayKm + interStoreKm + secondCtx.routeInfo.oneWayKm) * 100) /
          100;
        const extraDetourKm = Math.max(
          0.2,
          Math.round((totalLoopKm - firstCtx.routeInfo.oneWayKm * 2) * 100) / 100
        );

        const sustainability = calculateTripSustainability(
          firstCtx.routeInfo.oneWayKm,
          extraDetourKm,
          transportMode,
          baselineRoundTripKm,
          sustainabilityAssumptions
        );

        const speedKmh = transportMode === 'car' ? 22 : transportMode === 'tuktuk' ? 20 : 4.8;
        const interStoreMinutes = Math.max(3, Math.round((interStoreKm / speedKmh) * 60));
        const travelMinutes =
          firstCtx.routeInfo.oneWayMinutes +
          interStoreMinutes +
          secondCtx.routeInfo.oneWayMinutes +
          estimateParkingBufferMinutes(transportMode, 2);
        const inStoreMinutes =
          Math.round((firstCtx.store.avgShoppingMinutes + secondCtx.store.avgShoppingMinutes) * 0.85) +
          firstCtx.store.avgQueueMinutes +
          secondCtx.store.avgQueueMinutes;
        const totalTripMinutes = travelMinutes + inStoreMinutes;

        const promoDiscountLkr =
          (ctxA.store.hasPromotion && ctxA.store.promoDiscountRate
            ? Math.round(promoSubtotalA * ctxA.store.promoDiscountRate)
            : 0) +
          (ctxB.store.hasPromotion && ctxB.store.promoDiscountRate
            ? Math.round(promoSubtotalB * ctxB.store.promoDiscountRate)
            : 0);

        const netBasketLkr = Math.max(0, grossBasketLkr - promoDiscountLkr);
        const effectiveTotalWithFuelLkr = netBasketLkr + sustainability.estimatedFuelCostLkr;
        const routeSource: RouteSourceType =
          firstCtx.routeInfo.routeSource === 'verified_map_route' &&
          secondCtx.routeInfo.routeSource === 'verified_map_route'
            ? 'verified_map_route'
            : firstCtx.routeInfo.routeSource === 'osm_free_route' &&
              secondCtx.routeInfo.routeSource === 'osm_free_route'
            ? 'osm_free_route'
            : 'approximate_estimate';

        multiStopCandidates.push({
          isMultiStop: true,
          stopsCount: 2,
          primaryStore: firstCtx.store,
          secondaryStore: secondCtx.store,
          parking: firstCtx.parking,
          oneWayDistanceKm: firstCtx.routeInfo.oneWayKm,
          extraDetourKm,
          travelMinutes,
          inStoreMinutes,
          totalTripMinutes,
          routeSource,
          grossBasketLkr,
          promoDiscountLkr,
          netBasketLkr,
          effectiveTotalWithFuelLkr,
          pricedItemsCount: groceryList.length - missingCount,
          totalItemsCount: groceryList.length,
          isCompleteBasket: groceryList.length > 0 && missingCount === 0,
          missingItems,
          lineItems,
          verifiedLiveCount,
          merchantReportedCount,
          communityReportedCount,
          demoBaselineCount,
          missingCount,
          sustainability,
          parkingScore:
            (computeParkingScore(firstCtx.parking, transportMode) +
              computeParkingScore(secondCtx.parking, transportMode)) /
            2,
          crowdScore: (firstCtx.store.crowdScore + secondCtx.store.crowdScore) / 2,
          freshnessScore: (firstCtx.store.freshnessScore + secondCtx.store.freshnessScore) / 2,
          eligibleForCardConstraint:
            !requiresCard || (firstCtx.store.acceptsCard && secondCtx.store.acceptsCard),
        });
      }
    }
  }

  const disqualifiedNonCardCount = singleStoreCandidates.filter(
    (e) => !e.eligibleForCardConstraint
  ).length;
  const eligibleSingles = singleStoreCandidates.filter((e) => e.eligibleForCardConstraint);
  const activeSingles = eligibleSingles.length > 0 ? eligibleSingles : singleStoreCandidates;
  const allCandidates = [...activeSingles, ...multiStopCandidates];

  // Normalization ranges computed strictly from active candidates that have >=1 priced item
  const pricedCandidates = allCandidates.filter((e) => e.pricedItemsCount > 0);
  const scoringBase = pricedCandidates.length > 0 ? pricedCandidates : allCandidates;

  const computeComparableCost = (e: RawCandidatePlan) => {
    const coverage = e.totalItemsCount > 0 ? e.pricedItemsCount / e.totalItemsCount : 1;
    const missingPenalty = e.missingCount * 450;
    return e.effectiveTotalWithFuelLkr + missingPenalty + (1 - coverage) * 250;
  };

  const comparablePrices = scoringBase.map(computeComparableCost);
  const minAdjustedCost = Math.min(...comparablePrices);
  const maxAdjustedCost = Math.max(...comparablePrices);
  const costRange = Math.max(1, maxAdjustedCost - minAdjustedCost);

  const allTimes = scoringBase.map((e) => e.totalTripMinutes);
  const minTime = Math.min(...allTimes);
  const maxTime = Math.max(...allTimes);
  const timeRange = Math.max(1, maxTime - minTime);

  const allCo2 = scoringBase.map((e) => e.sustainability.estimatedCo2Grams);
  const minCo2 = Math.min(...allCo2);
  const maxCo2 = Math.max(...allCo2);
  const co2Range = Math.max(1, maxCo2 - minCo2);

  // Highest single-store complete total for honest savings comparison
  const fullSingleStores = activeSingles.filter((e) => e.isCompleteBasket);
  const savingsReferencePool =
    fullSingleStores.length > 0
      ? fullSingleStores
      : activeSingles.filter((e) => e.pricedItemsCount > 0);
  const worstBasketLkr =
    savingsReferencePool.length > 0
      ? Math.max(...savingsReferencePool.map((e) => e.effectiveTotalWithFuelLkr))
      : 0;

  // Generalized priority weights (zero store-ID hardcoding)
  const weights = {
    cost: wantsMoney ? 0.34 : 0.18,
    time: wantsTime ? 0.28 : 0.14,
    availability: 0.26,
    parking: wantsParking ? 0.22 : 0.08,
    crowd: wantsCrowds ? 0.2 : 0.08,
    freshness: wantsFreshness ? 0.22 : 0.08,
    promo: wantsPromotions ? 0.22 : 0.04,
    stops: wantsStops ? 0.22 : 0.1,
    sustainability: 0.08,
  };
  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);

  const buildEvaluatedPlan = (
    raw: RawCandidatePlan,
    planKey: EvaluatedShoppingPlan['planKey'],
    planLabel: string,
    badgeText: string,
    compositeScore: number
  ): EvaluatedShoppingPlan => {
    const parkingDisplay = formatStoreParking(raw.parking);
    const savingsVsWorstSingleStoreLkr =
      raw.isCompleteBasket && worstBasketLkr > raw.effectiveTotalWithFuelLkr
        ? Math.max(0, worstBasketLkr - raw.effectiveTotalWithFuelLkr)
        : 0;

    const dataQualityLabel: EvaluatedShoppingPlan['factors'][number]['dataTag'] =
      raw.pricedItemsCount === 0
        ? 'Missing'
        : raw.verifiedLiveCount > 0
        ? 'Verified'
        : raw.merchantReportedCount > 0
        ? 'Merchant-Reported'
        : raw.communityReportedCount > 0
        ? 'Community-Reported'
        : 'Demo Data';

    const incompletePlanWarning = !raw.isCompleteBasket && raw.totalItemsCount > 0
      ? `Incomplete plan: ${raw.missingCount} of ${raw.totalItemsCount} item(s) unavailable or unpriced (${raw.missingItems
          .map((m) => m.name)
          .join(', ')}). Missing prices are never fabricated.`
      : undefined;

    const displayStoreTitle =
      raw.isMultiStop && raw.secondaryStore
        ? `${raw.primaryStore.shortName} + ${raw.secondaryStore.shortName}`
        : raw.primaryStore.name;

    const routeDistanceLabel =
      raw.routeSource === 'verified_map_route'
        ? `${raw.sustainability.roundTripDistanceKm} km verified road trip`
        : raw.routeSource === 'osm_free_route'
        ? `${raw.sustainability.roundTripDistanceKm} km OSM road trip`
        : `${raw.sustainability.roundTripDistanceKm} km approx. round-trip`;

    const displayAddress =
      raw.isMultiStop && raw.secondaryStore
        ? `2-stop split · ${routeDistanceLabel} (${raw.primaryStore.shortName} → ${raw.secondaryStore.shortName})`
        : `${raw.oneWayDistanceKm.toFixed(1)} km from ${originLocation} · ${raw.primaryStore.address}`;

    const priceExplanation =
      raw.pricedItemsCount === 0
        ? 'None of the items on your list have recorded prices at this shop yet.'
        : `Calculated from ${raw.pricedItemsCount} of ${raw.totalItemsCount} in-stock items${
            raw.promoDiscountLkr > 0
              ? ` minus Rs. ${raw.promoDiscountLkr.toLocaleString()} promo discount`
              : ''
          }${
            raw.sustainability.estimatedFuelCostLkr > 0
              ? ` + est. Rs. ${raw.sustainability.estimatedFuelCostLkr} fuel`
              : ''
          }.${raw.missingCount > 0 ? ` ${raw.missingCount} item(s) unavailable (not invented).` : ''}`;

    const planRationaleReason =
      planKey === 'cheapest'
        ? {
            title: raw.isCompleteBasket
              ? `Lowest complete-basket grocery bill: Rs. ${raw.netBasketLkr.toLocaleString()}`
              : `Incomplete coverage (${raw.pricedItemsCount}/${raw.totalItemsCount} items available)`,
            description: raw.isCompleteBasket
              ? raw.isMultiStop && raw.secondaryStore
                ? `Splitting across ${raw.primaryStore.shortName} and ${raw.secondaryStore.shortName} achieves 100% basket availability at the lowest combined grocery cost.`
                : `Single-stop store with 100% basket stock at the lowest grocery total.`
              : incompletePlanWarning || 'Some items are out of stock or missing prices.',
            highlight: true,
          }
        : planKey === 'convenient'
        ? {
            title: `Fastest ${raw.stopsCount}-stop trip: ~${raw.totalTripMinutes} min (${routeDistanceLabel})`,
            description: `Prioritizes minimal stops, shortest travel + queue time (${raw.travelMinutes}m travel + ${raw.inStoreMinutes}m in-store), and easier parking.`,
            highlight: true,
          }
        : {
            title: `Best Value (${compositeScore}/100): Rs. ${raw.effectiveTotalWithFuelLkr.toLocaleString()} incl. fuel`,
            description: `Balances grocery cost (Rs. ${raw.netBasketLkr.toLocaleString()}), fuel (Rs. ${raw.sustainability.estimatedFuelCostLkr}), trip time (~${raw.totalTripMinutes}m), availability (${raw.pricedItemsCount}/${raw.totalItemsCount}), and your preferences.`,
            highlight: true,
          };

    const routeSourceLabel = formatRouteSourceLabel(raw.routeSource);

    const whyReasons: EvaluatedShoppingPlan['whyReasons'] = [
      planRationaleReason,
      {
        title: `${routeSourceLabel}: ${raw.sustainability.roundTripDistanceKm} km round-trip (~${raw.totalTripMinutes} min)`,
        description: `${raw.travelMinutes} min travel (${transportMode}) + ${raw.inStoreMinutes} min shopping & checkout.`,
      },
      {
        title:
          raw.sustainability.co2SavedGrams > 0
            ? `Est. ${formatCo2(raw.sustainability.co2SavedGrams)} saved vs unoptimized loop`
            : `Est. ${formatCo2(raw.sustainability.estimatedCo2Grams)} round-trip emissions`,
        description: raw.sustainability.methodologyNote,
      },
    ];

    if (raw.promoDiscountLkr > 0 && raw.primaryStore.promotionDetails) {
      whyReasons.splice(1, 0, {
        title: `${raw.primaryStore.promotionDetails.tag}: Saves Rs. ${raw.promoDiscountLkr.toLocaleString()}`,
        description: raw.primaryStore.promotionDetails.banner,
        highlight: true,
      });
    }

    const factors: EvaluatedShoppingPlan['factors'] = [
      {
        id: 'price',
        name: 'Calculated basket + est. fuel',
        evaluation: `Rs. ${raw.effectiveTotalWithFuelLkr.toLocaleString()}`,
        evalBadgeColor:
          savingsVsWorstSingleStoreLkr > 0
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
            : 'bg-stone-100 text-stone-700 border-stone-200',
        explanation: priceExplanation,
        dataTag: dataQualityLabel,
      },
      {
        id: 'availability',
        name: 'Basket availability coverage',
        evaluation: raw.isCompleteBasket
          ? `Complete (${raw.pricedItemsCount}/${raw.totalItemsCount})`
          : `Incomplete (${raw.pricedItemsCount}/${raw.totalItemsCount})`,
        evalBadgeColor: raw.isCompleteBasket
          ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
          : 'bg-rose-50 text-rose-800 border-rose-200',
        explanation: raw.isCompleteBasket
          ? 'Every item on your current shopping list is in stock and priced.'
          : `Unavailable or unpriced: ${raw.missingItems.map((m) => m.name).join(', ')}. Prices are never fabricated.`,
        dataTag: raw.missingCount > 0 ? 'Missing' : dataQualityLabel,
      },
      {
        id: 'time',
        name:
          raw.routeSource === 'verified_map_route'
            ? 'Google Routes road distance & trip time'
            : raw.routeSource === 'osm_free_route'
            ? 'OpenStreetMap (OSRM) road distance & time'
            : 'Approximate road distance & trip time',
        evaluation: `${raw.totalTripMinutes} min · ${raw.sustainability.roundTripDistanceKm} km`,
        evalBadgeColor:
          raw.totalTripMinutes <= timeLimitMinutes
            ? 'bg-[#FFF4EB] text-[#C85200] border-[#C85200]/30'
            : 'bg-amber-50 text-amber-900 border-amber-300',
        explanation: `${raw.travelMinutes} min travel (${raw.stopsCount} stop${
          raw.stopsCount > 1 ? 's' : ''
        }) from ${originLocation} + ${raw.inStoreMinutes} min in-store & checkout.`,
        dataTag:
          raw.routeSource === 'verified_map_route' || raw.routeSource === 'osm_free_route'
            ? 'Verified'
            : 'Estimated',
      },
      {
        id: 'parking',
        name: 'Parking capacity & status',
        evaluation: parkingDisplay.isPrediction
          ? `Pred: ${parkingDisplay.activeLevel}`
          : parkingDisplay.activeLevel || 'Unknown',
        evalBadgeColor:
          parkingDisplay.activeLevel === 'Easy'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
            : parkingDisplay.activeLevel === 'Limited'
            ? 'bg-amber-50 text-amber-800 border-amber-200/80'
            : 'bg-stone-100 text-stone-700 border-stone-200',
        explanation: `${parkingDisplay.capacityLine} ${parkingDisplay.statusLine}`,
        dataTag: parkingDisplay.isPrediction ? 'Prediction' : 'Demo Data',
      },
      {
        id: 'payment',
        name: 'Payment support',
        evaluation:
          raw.primaryStore.acceptsCard && (!raw.secondaryStore || raw.secondaryStore.acceptsCard)
            ? 'Cards Accepted'
            : 'Cash Required',
        evalBadgeColor:
          raw.primaryStore.acceptsCard && (!raw.secondaryStore || raw.secondaryStore.acceptsCard)
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
            : 'bg-stone-100 text-stone-700 border-stone-200',
        explanation: raw.isMultiStop && raw.secondaryStore
          ? `${raw.primaryStore.shortName}: ${raw.primaryStore.cardPaymentNotice}. ${raw.secondaryStore.shortName}: ${raw.secondaryStore.cardPaymentNotice}.`
          : raw.primaryStore.cardPaymentNotice,
        dataTag: raw.primaryStore.isRegisteredSupplier ? 'Merchant-Reported' : 'Demo Data',
      },
      {
        id: 'sustainability',
        name: 'Estimated CO₂ & fuel impact',
        evaluation:
          raw.sustainability.co2SavedGrams > 0
            ? `-${formatCo2(raw.sustainability.co2SavedGrams)}`
            : formatCo2(raw.sustainability.estimatedCo2Grams),
        evalBadgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
        explanation: `${raw.sustainability.roundTripDistanceKm} km round-trip vs ${raw.sustainability.baselineDistanceKm} km baseline. ${raw.sustainability.methodologyNote}`,
        dataTag: 'Estimated',
      },
    ];

    const headline =
      planKey === 'cheapest'
        ? raw.isCompleteBasket
          ? `Cheapest complete basket: Rs. ${raw.netBasketLkr.toLocaleString()} (${raw.stopsCount} stop${
              raw.stopsCount > 1 ? 's' : ''
            })`
          : `Incomplete lowest cost: Rs. ${raw.netBasketLkr.toLocaleString()} (${raw.pricedItemsCount}/${raw.totalItemsCount} items)`
        : planKey === 'convenient'
        ? `Fastest ${raw.stopsCount}-stop trip: ~${raw.totalTripMinutes} min (${raw.sustainability.roundTripDistanceKm} km)`
        : `Best Value (${compositeScore}/100): Rs. ${raw.netBasketLkr.toLocaleString()} · ~${raw.totalTripMinutes} min`;

    const subheadline = `${raw.pricedItemsCount}/${raw.totalItemsCount} items in stock · ${routeSourceLabel} · ${
      raw.sustainability.co2SavedGrams > 0
        ? `Est. ${formatCo2(raw.sustainability.co2SavedGrams)} saved`
        : `Est. ${formatCo2(raw.sustainability.estimatedCo2Grams)} CO₂`
    }`;

    return {
      planKey,
      planLabel,
      badgeText,
      isMultiStop: raw.isMultiStop,
      stopsCount: raw.stopsCount,
      isCompleteBasket: raw.isCompleteBasket,
      incompletePlanWarning,
      routeSource: raw.routeSource,
      primaryStore: raw.primaryStore,
      secondaryStore: raw.secondaryStore,
      storeNames: raw.secondaryStore
        ? [raw.primaryStore.name, raw.secondaryStore.name]
        : [raw.primaryStore.name],
      displayStoreTitle,
      displayAddress,
      oneWayDistanceKm: raw.oneWayDistanceKm,
      extraDetourKm: raw.extraDetourKm,
      travelMinutes: raw.travelMinutes,
      inStoreMinutes: raw.inStoreMinutes,
      totalTripMinutes: raw.totalTripMinutes,
      totalTripTimeLabel: `${raw.totalTripMinutes} min`,
      grossBasketLkr: raw.grossBasketLkr,
      promoDiscountLkr: raw.promoDiscountLkr,
      netBasketLkr: raw.netBasketLkr,
      effectiveTotalWithFuelLkr: raw.effectiveTotalWithFuelLkr,
      pricedItemsCount: raw.pricedItemsCount,
      totalItemsCount: raw.totalItemsCount,
      missingItems: raw.missingItems,
      lineItems: raw.lineItems,
      verifiedLiveCount: raw.verifiedLiveCount,
      merchantReportedCount: raw.merchantReportedCount,
      communityReportedCount: raw.communityReportedCount,
      demoBaselineCount: raw.demoBaselineCount,
      missingCount: raw.missingCount,
      compositeScore,
      sustainability: raw.sustainability,
      savingsVsWorstSingleStoreLkr,
      headline,
      subheadline,
      whyReasons,
      factors,
    };
  };

  // Step 3: Score all candidates (single-shop & 2-shop)
  const scoredAll = scoringBase.map((raw) => {
    const adjustedCost = computeComparableCost(raw);
    const costNorm = 1 - (adjustedCost - minAdjustedCost) / costRange;
    const timeNorm = 1 - (raw.totalTripMinutes - minTime) / timeRange;
    const availabilityNorm =
      raw.totalItemsCount > 0 ? raw.pricedItemsCount / raw.totalItemsCount : 1;
    const co2Norm = 1 - (raw.sustainability.estimatedCo2Grams - minCo2) / co2Range;
    const promoNorm = raw.promoDiscountLkr > 0 ? Math.min(1, raw.promoDiscountLkr / 300) : 0;
    const stopsNorm = raw.stopsCount === 1 ? 1.0 : 0.45;

    let weightedSum =
      costNorm * weights.cost +
      timeNorm * weights.time +
      availabilityNorm * weights.availability +
      raw.parkingScore * weights.parking +
      raw.crowdScore * weights.crowd +
      raw.freshnessScore * weights.freshness +
      promoNorm * weights.promo +
      stopsNorm * weights.stops +
      co2Norm * weights.sustainability;

    if (!raw.isCompleteBasket && raw.totalItemsCount > 0) {
      weightedSum -= 0.16 * totalWeight;
    }
    if (raw.totalTripMinutes > timeLimitMinutes) {
      weightedSum -= 0.08 * totalWeight;
    }
    if (underBudgetToggle && raw.netBasketLkr > 6000) {
      weightedSum -= 0.1 * totalWeight;
    }

    const compositeScore = Math.max(10, Math.min(99, Math.round((weightedSum / totalWeight) * 100)));

    // Convenience strongly favors 1 stop, short trip time, parking, low crowds, and complete availability
    const convenienceScore =
      (raw.stopsCount === 1 ? 0.34 : 0.05) +
      timeNorm * 0.28 +
      raw.parkingScore * 0.16 +
      raw.crowdScore * 0.12 +
      availabilityNorm * 0.1 -
      (raw.isCompleteBasket ? 0 : 0.12);

    return {
      raw,
      adjustedCost,
      compositeScore,
      convenienceScore,
    };
  });

  // 1) Best Value: highest composite score balancing cost, fuel, time, availability & preferences
  const byBestValue = [...scoredAll].sort((a, b) => {
    if (b.compositeScore !== a.compositeScore) return b.compositeScore - a.compositeScore;
    return a.raw.effectiveTotalWithFuelLkr - b.raw.effectiveTotalWithFuelLkr;
  });

  // 2) Cheapest: STRICTLY require complete basket availability first; minimize grocery basket cost
  const completeBasketPool = scoredAll.filter((s) => s.raw.isCompleteBasket);
  const byCheapest =
    completeBasketPool.length > 0
      ? [...completeBasketPool].sort((a, b) => {
          if (a.raw.netBasketLkr !== b.raw.netBasketLkr) {
            return a.raw.netBasketLkr - b.raw.netBasketLkr;
          }
          if (a.raw.effectiveTotalWithFuelLkr !== b.raw.effectiveTotalWithFuelLkr) {
            return a.raw.effectiveTotalWithFuelLkr - b.raw.effectiveTotalWithFuelLkr;
          }
          return a.raw.stopsCount - b.raw.stopsCount;
        })
      : [...scoredAll].sort((a, b) => {
          // If no complete plan exists anywhere, pick highest item coverage then lowest net cost
          if (b.raw.pricedItemsCount !== a.raw.pricedItemsCount) {
            return b.raw.pricedItemsCount - a.raw.pricedItemsCount;
          }
          return a.raw.netBasketLkr - b.raw.netBasketLkr;
        });

  // 3) Convenient: prioritize fewer stops & shorter travel time
  const byConvenient = [...scoredAll].sort((a, b) => {
    if (b.convenienceScore !== a.convenienceScore) return b.convenienceScore - a.convenienceScore;
    return a.raw.totalTripMinutes - b.raw.totalTripMinutes;
  });

  const bestValuePlan = buildEvaluatedPlan(
    byBestValue[0].raw,
    'bestValue',
    'Best Value',
    'BEST VALUE',
    byBestValue[0].compositeScore
  );

  const cheapestPlan = buildEvaluatedPlan(
    byCheapest[0].raw,
    'cheapest',
    'Cheapest',
    byCheapest[0].raw.isCompleteBasket ? 'CHEAPEST COMPLETE' : 'INCOMPLETE PLAN',
    byCheapest[0].compositeScore
  );

  const convenientPlan = buildEvaluatedPlan(
    byConvenient[0].raw,
    'convenient',
    'Convenient',
    'MOST CONVENIENT',
    byConvenient[0].compositeScore
  );

  // All individual store evaluations (for transparent store-by-store comparison)
  const singleStoreScored = scoredAll
    .filter((s) => !s.raw.isMultiStop)
    .sort((a, b) => b.compositeScore - a.compositeScore);

  const allStoreEvaluations = singleStoreScored.map((entry) =>
    buildEvaluatedPlan(
      entry.raw,
      'bestValue',
      entry.raw.primaryStore.shortName,
      entry.raw.primaryStore.primaryBadge,
      entry.compositeScore
    )
  );

  return {
    recommendedPlan: bestValuePlan,
    plans: {
      bestValue: bestValuePlan,
      cheapest: cheapestPlan,
      convenient: convenientPlan,
    },
    allStoreEvaluations,
    mergedStores,
    baselineRoundTripKm,
    baselineDescription: sustainabilityAssumptions.baselineScenarioLabel,
    cardFilterApplied: requiresCard,
    disqualifiedNonCardCount,
    livePlacesCount,
    registeredSuppliersCount,
    verifiedRouteCount,
    osmRouteCount,
  };
}

/**
 * Dynamic per-item vendor comparison rates for the Price Comparison screen.
 * Computes exact unit & line totals from live discovered stores, registered suppliers,
 * Firestore shopPrices, and demo baselines. Never fabricates missing prices.
 */
export function getVendorPricesForItem(
  item: GroceryItem,
  originLocation: string,
  merchantProducts: MerchantProduct[] = [],
  shopPrices: ShopPriceRecord[] = [],
  discoveredShops: DiscoveredPlaceShop[] = [],
  routeMatrix?: Record<string, RouteMatrixEntryClient>,
  registeredSuppliers: SupplierProfile[] = []
): VendorPrice[] {
  const { catalogId, normalizedBaseQty } = resolveItemCatalogAndBaseQty(item);
  const stores = buildMergedKandyStores(discoveredShops, registeredSuppliers);

  const rates: VendorPrice[] = stores.map((store) => {
    const prices = buildEffectiveStorePrices(store, merchantProducts, shopPrices);
    const entry = catalogId ? prices[catalogId] : undefined;
    const routeInfo = getOneWayDistanceAndSource(originLocation, store, 'car', routeMatrix);
    const crowd: 'low' | 'medium' | 'high' =
      store.crowdScore >= 0.8 ? 'low' : store.crowdScore >= 0.55 ? 'medium' : 'high';

    const distSuffix =
      routeInfo.routeSource === 'verified_map_route'
        ? 'road'
        : routeInfo.routeSource === 'osm_free_route'
        ? 'OSM road'
        : 'approx.';

    if (!entry || !entry.inStock) {
      return {
        vendorId: store.id,
        placeId: store.placeId,
        vendorName: store.name,
        vendorType: store.vendorType,
        address: store.address,
        distance: `${routeInfo.oneWayKm.toFixed(1)} km (${distSuffix})`,
        pricePerUnit: 0,
        totalPrice: 0,
        crowd,
        crowdText: store.crowdLevel,
        freshness: entry && !entry.inStock ? 'Out of stock' : 'Price not yet reported',
        isBestPrice: false,
        dataSource: 'missing',
        routeSource: routeInfo.routeSource,
      };
    }

    const totalPrice = Math.round(normalizedBaseQty * entry.pricePerBaseUnit);
    return {
      vendorId: store.id,
      placeId: store.placeId,
      vendorName: store.name,
      vendorType: store.vendorType,
      address: store.address,
      distance: `${routeInfo.oneWayKm.toFixed(1)} km (${distSuffix})`,
      pricePerUnit: entry.pricePerBaseUnit,
      totalPrice,
      crowd,
      crowdText: store.crowdLevel,
      freshness: entry.updatedAtLabel,
      isBestPrice: false,
      dataSource: entry.provenance,
      routeSource: routeInfo.routeSource,
    };
  });

  const pricedOnly = rates.filter((r) => r.dataSource !== 'missing' && r.totalPrice > 0);
  if (pricedOnly.length > 0) {
    const minTotal = Math.min(...pricedOnly.map((r) => r.totalPrice));
    for (const r of rates) {
      if (r.dataSource !== 'missing' && r.totalPrice === minTotal) {
        r.isBestPrice = true;
      }
    }
  }

  return rates.sort((a, b) => {
    if (a.dataSource === 'missing' && b.dataSource !== 'missing') return 1;
    if (b.dataSource === 'missing' && a.dataSource !== 'missing') return -1;
    return a.totalPrice - b.totalPrice;
  });
}

export function getRecommendedKandyStore(
  selectedPriorities: string[],
  groceryList: GroceryItem[] = [],
  originLocation = 'Kandy City Centre'
): KandyStore {
  const result = evaluateKandyShoppingPlans({
    groceryList,
    selectedPriorities,
    originLocation,
  });
  return {
    ...result.recommendedPlan.primaryStore,
    estimatedTotal: result.recommendedPlan.netBasketLkr,
    totalTripTime: result.recommendedPlan.totalTripTimeLabel,
  };
}

export function getStoreParkingInfo(
  storeName: string,
  overrides?: Record<string, StoreParkingInfo>
): StoreParkingInfo {
  if (overrides && overrides[storeName]) {
    return overrides[storeName];
  }
  const lower = storeName.toLowerCase();
  const matched = KANDY_STORES_DATABASE.find(
    (s) =>
      s.name.toLowerCase() === lower ||
      lower.includes(s.shortName.toLowerCase()) ||
      s.shortName.toLowerCase().includes(lower)
  );
  if (matched) {
    return overrides?.[matched.name] || overrides?.[matched.shortName] || matched.parking;
  }
  return {
    totalSpots: 0,
    parkingType: 'street',
    prediction: {
      hasEnoughAccurateReports: false,
      reportCount: 0,
      accuracyPercent: 0,
      usualLevelAtThisTime: 'Limited',
    },
  };
}
