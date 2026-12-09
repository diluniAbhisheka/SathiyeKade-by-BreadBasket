export type UserRole = 'shopper' | 'merchant';

export type Language = 'en' | 'si' | 'ta';

export type ShopperTab = 'home' | 'clearance' | 'list' | 'basket' | 'profile';

export type MerchantTab = 'dashboard' | 'prices' | 'stock' | 'insights';

export type Screen =
  | 'splash'
  | 'role_select'
  | 'login'
  | 'signup'
  | 'shopper_home'
  | 'shopper_list_entry'
  | 'shopper_matching'
  | 'shopper_comparison'
  | 'shopper_basket'
  | 'shopper_preferences'
  | 'shopper_recommendation'
  | 'shopper_why_recommended'
  | 'shopper_community_update'
  | 'shopper_summary'
  | 'shopper_clearance'
  | 'shopper_profile'
  | 'merchant_dashboard'
  | 'merchant_prices'
  | 'merchant_stock'
  | 'merchant_insights';

/**
 * Six-tier canonical data provenance taxonomy required across pricing, stock, and routes.
 */
export type DataProvenance =
  | 'verified'
  | 'merchant_reported'
  | 'community_reported'
  | 'estimated'
  | 'demo'
  | 'missing';

export type DataSourceType =
  | 'verified_live'
  | 'demo_baseline'
  | 'estimated'
  | 'missing'
  | 'gemini_ai_confirmed'
  | 'user_manual'
  | 'community_report'
  | DataProvenance;

export type RouteSourceType =
  | 'verified_map_route'
  | 'osm_free_route'
  | 'approximate_estimate'
  | 'estimated_fallback';

export type SupplierType = 'supermarket' | 'kade' | 'farmer' | 'home_gardener';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface SupplierProfile {
  id: string;
  ownerUid?: string;
  name: string;
  supplierType: SupplierType;
  zone: string;
  collectionAddress: string;
  collectionNotes?: string;
  location: LatLngPoint;
  openingHours: string;
  acceptsCard: boolean;
  parkingSpots: number;
  parkingType: ParkingType;
  verifiedSupplier: boolean;
  source: 'supplier_registered' | 'demo';
  updatedAtIso?: string;
  updatedAtLabel?: string;
}

export interface DiscoveredPlaceShop {
  placeId: string;
  name: string;
  address: string;
  location: LatLngPoint;
  types: string[];
  primaryType: string;
  primaryTypeLabel: string;
  businessStatus: string;
  openNow: boolean | null;
  weekdayDescriptions: string[];
  googleMapsUri: string;
  osmUri?: string;
  source: 'google_places_live' | 'osm_live';
  fetchedAt: string;
}

export interface RouteMatrixEntryClient {
  destinationId: string;
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  durationMinutes: number;
  condition: string;
  routeSource: 'verified_map_route' | 'osm_free_route' | 'approximate_estimate';
}

export interface ComputedRouteStepClient {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
}

export interface ComputedRouteLegClient {
  legIndex: number;
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  durationMinutes: number;
  steps: ComputedRouteStepClient[];
}

export interface ComputedRouteClient {
  totalDistanceMeters: number;
  totalDistanceKm: number;
  totalDurationSeconds: number;
  totalDurationMinutes: number;
  optimizedIntermediateWaypointIndex?: number[];
  legs: ComputedRouteLegClient[];
  geometry?: LatLngPoint[];
  travelMode: 'DRIVE' | 'WALK';
  routeSource: 'verified_map_route' | 'osm_free_route' | 'approximate_estimate';
  provider?: 'google_routes' | 'osrm_public' | 'approximate_haversine';
  attribution?: string;
  approximationNote?: string;
  fallbackUsed?: boolean;
  fallbackReason?: string;
  fetchedAt: string;
}

export interface ShopPriceRecord {
  id: string;
  /** Canonical shop identifier (OSM id, supplier id, optional Google placeId, or demo store id) */
  shopId: string;
  placeId?: string;
  /** Human label used only for user-submitted/merchant records (not scraped external copies) */
  shopLabel: string;
  catalogId: string;
  productName: string;
  packagePriceLkr: number;
  packageSizeValue: number;
  packageSizeUnit: string;
  pricePerBaseUnit: number;
  basePriceUnit: 'kg' | 'pcs' | 'L' | 'pack' | 'bundle' | 'bottle';
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  source: Exclude<DataProvenance, 'missing' | 'estimated'>;
  submittedByUid?: string;
  userConfirmed: boolean;
  updatedAtIso?: string;
  updatedAtLabel: string;
}

export interface MerchantProfile {
  uid: string;
  shopName: string;
  placeId?: string;
  supplierType?: SupplierType;
  verifiedMerchant: boolean;
  role: 'merchant';
  updatedAtIso?: string;
}

export interface GroceryItem {
  id: string;
  catalogId?: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  normalizedBaseQty?: number;
  priceUnit?: 'kg' | 'pcs' | 'L' | 'pack' | 'bundle' | 'bottle';
  inputRaw?: string;
  icon: string;
  matchConfidence?: 'exact' | 'high' | 'uncertain' | 'unmatched';
  needsConfirmation?: boolean;
  matchReason?: string;
  source?: 'manual' | 'gemini_ai_confirmed' | 'demo';
  updatedAtIso?: string;
}

export interface ExtractedGroceryItem {
  rawText: string;
  normalizedName: string;
  quantity: number;
  unit: string;
  confidence: 'high' | 'medium' | 'low';
  needsConfirmation: boolean;
  uncertaintyReason?: string;
  detectedLanguage?: string;
  unitPriceLkr?: number;
  lineTotalLkr?: number;
  packageSizeText?: string;
}

export interface ExtractionApiResponse {
  isValidGroceryImage: boolean;
  documentType: 'handwritten_list' | 'printed_receipt' | 'text_input' | 'other';
  detectedLanguages: string[];
  warningMessage?: string;
  receiptStoreName?: string;
  receiptDate?: string;
  items: ExtractedGroceryItem[];
  modelUsed: string;
  extractedAt: string;
}

export interface VendorPrice {
  vendorId: string;
  vendorName: string;
  vendorType: string;
  address: string;
  distance: string;
  pricePerUnit: number;
  totalPrice: number;
  crowd: 'low' | 'medium' | 'high';
  crowdText: string;
  freshness: string;
  isBestPrice?: boolean;
  dataSource?: 'verified_live' | 'demo_baseline' | 'missing' | DataProvenance;
  routeSource?: RouteSourceType;
  placeId?: string;
}

export interface ClearanceItem {
  id: string;
  title: string;
  vendor: string;
  distance: string;
  category: string;
  discountPercent: number;
  discountPrice: number;
  originalPrice: number;
  unit: string;
  expiresIn: string;
  stockLeft: string;
  icon: string;
}

export interface MerchantProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  unit: string;
  lastUpdated: string;
  stockCount: number;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  needsUpdate?: boolean;
  icon: string;
  source?: 'merchant_verified' | 'merchant_reported' | 'demo_baseline';
  ownerUid?: string;
  placeId?: string;
  updatedAtIso?: string;
}

export interface FreshArrivalStory {
  id: string;
  title: string;
  vendor: string;
  timeAgo: string;
  description: string;
  icon: string;
  verifiedRate: string;
  badge: string;
  isGas?: boolean;
  imageUrl?: string;
  isFlier?: boolean;
}

export interface CommunityComment {
  id: string;
  author: string;
  avatar: string;
  timestamp: string;
  comment: string;
  vendorMention?: string;
  verifiedShopper: boolean;
}

export type FreshnessState =
  | 'Fresh items rated good'
  | 'Freshness looks mixed'
  | 'Freshness may vary today'
  | 'No recent freshness updates';

export type ConfidenceLevel =
  | 'High confidence'
  | 'Community estimate'
  | 'Limited recent reports';

export interface CommunityUpdateReport {
  id: string;
  type: 'freshness' | 'parking' | 'crowd' | 'stock' | 'general';
  text: string;
  author: string;
  timeAgo: string;
  helpfulCount: number;
  isHelpfulVoted?: boolean;
  storeName: string;
  tags?: string[];
  crowdRating?: 'Quiet' | 'Moderate' | 'Busy';
  parkingRating?: 'Easy' | 'Limited' | 'Difficult';
  freshnessRating?: 'Fresh' | 'Okay' | 'Poor';
  itemsFoundRating?: 'Everything found' | 'Some items missing';
  source?: 'community_verified' | 'demo_baseline';
  authorUid?: string;
  createdAtIso?: string;
}

export type ParkingLevel = 'Easy' | 'Limited' | 'Difficult';

export type ParkingType = 'covered' | 'open-air' | 'basement' | 'street';

export interface StoreParkingInfo {
  totalSpots: number;
  parkingType: ParkingType;
  recentReport?: {
    level: ParkingLevel;
    timeAgo: string;
    minutesAgo: number;
  };
  prediction?: {
    hasEnoughAccurateReports: boolean;
    reportCount: number;
    accuracyPercent: number;
    usualLevelAtThisTime: ParkingLevel;
  };
}

export type TransportMode = 'car' | 'tuktuk' | 'walk';
