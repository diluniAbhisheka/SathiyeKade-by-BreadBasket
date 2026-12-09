/**
 * Server-side Google Maps Platform proxy helpers for Sathiye Kade (Kandy, Sri Lanka).
 *
 * Uses strictly modern APIs:
 * - Places API (New): https://places.googleapis.com/v1/places:searchNearby & :searchText
 * - Routes API v2:    https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix
 *                     https://routes.googleapis.com/directions/v2:computeRoutes
 *
 * Documentation references:
 * - https://developers.google.com/maps/documentation/places/web-service/nearby-search?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 * - https://developers.google.com/maps/documentation/routes/compute_route_matrix?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 * - https://developers.google.com/maps/documentation/routes/compute_route_directions?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 *
 * Compliance & Reliability:
 * - Passes X-Goog-Maps-Solution-ID: gmp_mcp_codeassist_v1_aistudio on all requests.
 * - Uses minimal X-Goog-FieldMask headers to control SKU billing.
 * - Never retries HTTP 429, 403, or 400 automatically (latches errors & returns structured codes).
 * - Never fabricates shop locations or road distances.
 */

const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const PLACES_NEARBY_URL = 'https://places.googleapis.com/v1/places:searchNearby';
const PLACES_TEXT_URL = 'https://places.googleapis.com/v1/places:searchText';
const ROUTES_MATRIX_URL = 'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix';
const ROUTES_COMPUTE_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';

// Field mask keeps Places requests focused on required discovery metadata (no wildcard '*').
const PLACES_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.shortFormattedAddress',
  'places.location',
  'places.types',
  'places.primaryType',
  'places.primaryTypeDisplayName',
  'places.regularOpeningHours',
  'places.currentOpeningHours',
  'places.businessStatus',
  'places.googleMapsUri',
].join(',');

export interface LatLng {
  lat: number;
  lng: number;
}

export const KANDY_ORIGIN_COORDS: Record<string, LatLng> = {
  'Kandy City Centre': { lat: 7.2924, lng: 80.6373 },
  'Peradeniya Road': { lat: 7.274, lng: 80.614 },
  Katugastota: { lat: 7.3304, lng: 80.6213 },
  'Dalada Veediya': { lat: 7.2936, lng: 80.6395 },
};

export interface DiscoveredShop {
  placeId: string;
  name: string;
  address: string;
  location: LatLng;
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

export interface RouteMatrixEntry {
  destinationId: string;
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  durationMinutes: number;
  condition: string;
  routeSource: 'verified_map_route';
}

export interface ComputedRouteStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
}

export interface ComputedRouteLeg {
  legIndex: number;
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  durationMinutes: number;
  steps: ComputedRouteStep[];
}

export interface ComputedRouteResult {
  totalDistanceMeters: number;
  totalDistanceKm: number;
  totalDurationSeconds: number;
  totalDurationMinutes: number;
  optimizedIntermediateWaypointIndex?: number[];
  legs: ComputedRouteLeg[];
  travelMode: 'DRIVE' | 'WALK';
  routeSource: 'verified_map_route';
  fetchedAt: string;
}

export class GoogleMapsProxyError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isQuotaError: boolean;

  constructor(message: string, statusCode: number, code: string, isQuotaError = false) {
    super(message);
    this.name = 'GoogleMapsProxyError';
    this.statusCode = statusCode;
    this.code = code;
    this.isQuotaError = isQuotaError;
  }
}

export function getGoogleMapsApiKey(): string | null {
  // Prefer dedicated server-side key, falling back to optional provisioned secret
  const key = (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (!key || key === 'MY_GOOGLE_MAPS_API_KEY') return null;
  return key;
}

/**
 * Paid Google Maps APIs (Places/Routes) are strictly OPTIONAL and disabled by default.
 * They only run when the operator explicitly sets ENABLE_GOOGLE_MAPS=true AND configures a key.
 */
export function isGoogleMapsEnabled(): boolean {
  if (process.env.ZERO_COST_DEMO_MODE === 'true') return false;
  return process.env.ENABLE_GOOGLE_MAPS === 'true' && Boolean(getGoogleMapsApiKey());
}

export function parseGoogleDurationSeconds(durationRaw: unknown): number {
  if (typeof durationRaw !== 'string') return 0;
  const match = durationRaw.match(/^(\d+(?:\.\d+)?)s$/);
  if (!match) return 0;
  return Math.max(0, Math.round(parseFloat(match[1])));
}

function classifyGoogleApiError(status: number, bodyText: string, apiLabel: string): GoogleMapsProxyError {
  const upper = bodyText.toUpperCase();
  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('OVER_QUERY_LIMIT')) {
    return new GoogleMapsProxyError(
      `${apiLabel} quota limit reached right now. Showing estimated/demo fallback where available.`,
      429,
      'MAPS_QUOTA_EXCEEDED',
      true
    );
  }
  if (status === 403 || upper.includes('PERMISSION_DENIED') || upper.includes('API_KEY_INVALID')) {
    return new GoogleMapsProxyError(
      `${apiLabel} is not authorized for the configured API key. Please check API enablement and key restrictions.`,
      403,
      'MAPS_AUTH_ERROR',
      false
    );
  }
  if (status === 400 || upper.includes('INVALID_ARGUMENT')) {
    return new GoogleMapsProxyError(
      `${apiLabel} rejected the request parameters.`,
      400,
      'MAPS_INVALID_ARGUMENT',
      false
    );
  }
  return new GoogleMapsProxyError(
    `${apiLabel} is temporarily unavailable (HTTP ${status}).`,
    502,
    'MAPS_UPSTREAM_ERROR',
    false
  );
}

interface RawPlaceRecord {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  businessStatus?: string;
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  googleMapsUri?: string;
}

function normalizePlaceRecord(raw: RawPlaceRecord, fetchedAt: string): DiscoveredShop | null {
  if (!raw.id || !raw.displayName?.text) return null;
  const lat = raw.location?.latitude;
  const lng = raw.location?.longitude;
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  if (raw.businessStatus === 'CLOSED_PERMANENTLY') return null;

  const hours = raw.currentOpeningHours || raw.regularOpeningHours;
  return {
    placeId: raw.id,
    name: raw.displayName.text.trim(),
    address: (raw.shortFormattedAddress || raw.formattedAddress || 'Kandy, Sri Lanka').trim(),
    location: { lat, lng },
    types: Array.isArray(raw.types) ? raw.types.slice(0, 8) : [],
    primaryType: raw.primaryType || 'grocery_store',
    primaryTypeLabel: raw.primaryTypeDisplayName?.text || formatPrimaryType(raw.primaryType),
    businessStatus: raw.businessStatus || 'OPERATIONAL',
    openNow: typeof hours?.openNow === 'boolean' ? hours.openNow : null,
    weekdayDescriptions: Array.isArray(hours?.weekdayDescriptions)
      ? hours.weekdayDescriptions.slice(0, 7)
      : [],
    googleMapsUri:
      raw.googleMapsUri || `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(raw.id)}`,
    source: 'google_places_live',
    fetchedAt,
  };
}

function formatPrimaryType(primaryType?: string): string {
  if (!primaryType) return 'Grocery Store';
  return primaryType
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Deduplicates an array of discovered shops strictly by Google Place ID,
 * preserving first-seen order and discarding invalid records.
 */
export function deduplicateShopsByPlaceId(shops: DiscoveredShop[]): DiscoveredShop[] {
  const seen = new Set<string>();
  const unique: DiscoveredShop[] = [];
  for (const shop of shops) {
    const key = shop.placeId.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(shop);
  }
  return unique;
}

export async function discoverKandyShops(params: {
  center: LatLng;
  radiusMeters: number;
  query?: string;
  maxResults?: number;
  fetchImpl?: typeof fetch;
}): Promise<{ shops: DiscoveredShop[]; attribution: string; fetchedAt: string }> {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    throw new GoogleMapsProxyError(
      'Google Maps API key is not configured on the server.',
      503,
      'MAPS_NOT_CONFIGURED'
    );
  }

  const fetchFn = params.fetchImpl ?? fetch;
  const fetchedAt = new Date().toISOString();
  const radius = Math.max(500, Math.min(12000, params.radiusMeters || 4500));
  const maxResultCount = Math.max(1, Math.min(20, params.maxResults || 15));

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Goog-Api-Key': apiKey,
    'X-Goog-FieldMask': PLACES_FIELD_MASK,
    'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
  };

  const collected: DiscoveredShop[] = [];

  if (params.query && params.query.trim().length > 0) {
    // Text Search (New) biased to Kandy when user enters an explicit shop search
    const body = {
      textQuery: `${params.query.trim()} Kandy Sri Lanka`,
      maxResultCount,
      languageCode: 'en',
      regionCode: 'LK',
      locationBias: {
        circle: {
          center: { latitude: params.center.lat, longitude: params.center.lng },
          radius,
        },
      },
    };
    const res = await fetchFn(PLACES_TEXT_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw classifyGoogleApiError(res.status, errText, 'Google Places API (New)');
    }
    const json = (await res.json()) as { places?: RawPlaceRecord[] };
    for (const p of json.places ?? []) {
      const normalized = normalizePlaceRecord(p, fetchedAt);
      if (normalized) collected.push(normalized);
    }
  } else {
    // Nearby Search (New) for real supermarkets, grocery stores, and markets around Kandy
    const body = {
      includedTypes: ['supermarket', 'grocery_store', 'market'],
      maxResultCount,
      rankPreference: 'DISTANCE',
      languageCode: 'en',
      regionCode: 'LK',
      locationRestriction: {
        circle: {
          center: { latitude: params.center.lat, longitude: params.center.lng },
          radius,
        },
      },
    };
    const res = await fetchFn(PLACES_NEARBY_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw classifyGoogleApiError(res.status, errText, 'Google Places API (New)');
    }
    const json = (await res.json()) as { places?: RawPlaceRecord[] };
    for (const p of json.places ?? []) {
      const normalized = normalizePlaceRecord(p, fetchedAt);
      if (normalized) collected.push(normalized);
    }
  }

  return {
    shops: deduplicateShopsByPlaceId(collected),
    attribution: 'Powered by Google Maps',
    fetchedAt,
  };
}

export async function computeRouteMatrixForDestinations(params: {
  origin: LatLng;
  destinations: Array<{ id: string; location: LatLng }>;
  transportMode: 'car' | 'tuktuk' | 'walk';
  fetchImpl?: typeof fetch;
}): Promise<{ entries: RouteMatrixEntry[]; travelMode: 'DRIVE' | 'WALK'; fetchedAt: string }> {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    throw new GoogleMapsProxyError(
      'Google Maps API key is not configured on the server.',
      503,
      'MAPS_NOT_CONFIGURED'
    );
  }

  const destinations = params.destinations.slice(0, 15);
  if (destinations.length === 0) {
    return {
      entries: [],
      travelMode: params.transportMode === 'walk' ? 'WALK' : 'DRIVE',
      fetchedAt: new Date().toISOString(),
    };
  }

  const fetchFn = params.fetchImpl ?? fetch;
  const travelMode: 'DRIVE' | 'WALK' = params.transportMode === 'walk' ? 'WALK' : 'DRIVE';
  const fetchedAt = new Date().toISOString();

  const requestBody: Record<string, unknown> = {
    origins: [
      {
        waypoint: {
          location: {
            latLng: { latitude: params.origin.lat, longitude: params.origin.lng },
          },
        },
      },
    ],
    destinations: destinations.map((d) => ({
      waypoint: {
        location: {
          latLng: { latitude: d.location.lat, longitude: d.location.lng },
        },
      },
    })),
    travelMode,
  };

  if (travelMode === 'DRIVE') {
    requestBody.routingPreference = 'TRAFFIC_AWARE';
  }

  const res = await fetchFn(ROUTES_MATRIX_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'originIndex,destinationIndex,duration,distanceMeters,status,condition',
      'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
    },
    body: JSON.stringify(requestBody),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw classifyGoogleApiError(res.status, errText, 'Google Routes API (Matrix)');
  }

  const rawArray = (await res.json()) as Array<{
    originIndex?: number;
    destinationIndex?: number;
    distanceMeters?: number;
    duration?: string;
    condition?: string;
  }>;

  const entries: RouteMatrixEntry[] = [];
  if (Array.isArray(rawArray)) {
    for (const el of rawArray) {
      const idx = typeof el.destinationIndex === 'number' ? el.destinationIndex : -1;
      const dest = destinations[idx];
      if (!dest) continue;
      if (el.condition && el.condition !== 'ROUTE_EXISTS') continue;
      const distanceMeters = typeof el.distanceMeters === 'number' ? el.distanceMeters : 0;
      const durationSeconds = parseGoogleDurationSeconds(el.duration);
      if (distanceMeters <= 0 && durationSeconds <= 0) continue;

      entries.push({
        destinationId: dest.id,
        distanceMeters,
        distanceKm: Math.round((distanceMeters / 1000) * 100) / 100,
        durationSeconds,
        durationMinutes: Math.max(1, Math.round(durationSeconds / 60)),
        condition: el.condition || 'ROUTE_EXISTS',
        routeSource: 'verified_map_route',
      });
    }
  }

  return { entries, travelMode, fetchedAt };
}

export async function computeMultiStopRoute(params: {
  origin: LatLng;
  stops: LatLng[];
  returnToOrigin?: boolean;
  transportMode: 'car' | 'tuktuk' | 'walk';
  optimizeWaypointOrder?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<ComputedRouteResult> {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    throw new GoogleMapsProxyError(
      'Google Maps API key is not configured on the server.',
      503,
      'MAPS_NOT_CONFIGURED'
    );
  }

  if (params.stops.length === 0 || params.stops.length > 5) {
    throw new GoogleMapsProxyError(
      'Please provide between 1 and 5 shop stops for route calculation.',
      400,
      'MAPS_INVALID_ARGUMENT'
    );
  }

  const fetchFn = params.fetchImpl ?? fetch;
  const travelMode: 'DRIVE' | 'WALK' = params.transportMode === 'walk' ? 'WALK' : 'DRIVE';
  const fetchedAt = new Date().toISOString();
  const returnToOrigin = params.returnToOrigin !== false;

  const toWaypoint = (pt: LatLng) => ({
    location: {
      latLng: { latitude: pt.lat, longitude: pt.lng },
    },
  });

  const intermediates = returnToOrigin ? params.stops : params.stops.slice(0, -1);
  const destination = returnToOrigin ? params.origin : params.stops[params.stops.length - 1];

  const requestBody: Record<string, unknown> = {
    origin: toWaypoint(params.origin),
    destination: toWaypoint(destination),
    travelMode,
    languageCode: 'en-US',
    units: 'METRIC',
  };

  if (intermediates.length > 0) {
    requestBody.intermediates = intermediates.map(toWaypoint);
    if (params.optimizeWaypointOrder && intermediates.length >= 2) {
      requestBody.optimizeWaypointOrder = true;
    }
  }

  if (travelMode === 'DRIVE') {
    requestBody.routingPreference = 'TRAFFIC_AWARE';
  }

  const fieldMask = [
    'routes.duration',
    'routes.distanceMeters',
    'routes.optimizedIntermediateWaypointIndex',
    'routes.legs.duration',
    'routes.legs.distanceMeters',
    'routes.legs.steps.distanceMeters',
    'routes.legs.steps.staticDuration',
    'routes.legs.steps.navigationInstruction',
  ].join(',');

  const res = await fetchFn(ROUTES_COMPUTE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': fieldMask,
      'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
    },
    body: JSON.stringify(requestBody),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw classifyGoogleApiError(res.status, errText, 'Google Routes API (Directions)');
  }

  const json = (await res.json()) as {
    routes?: Array<{
      distanceMeters?: number;
      duration?: string;
      optimizedIntermediateWaypointIndex?: number[];
      legs?: Array<{
        distanceMeters?: number;
        duration?: string;
        steps?: Array<{
          distanceMeters?: number;
          staticDuration?: string;
          navigationInstruction?: { instructions?: string };
        }>;
      }>;
    }>;
  };

  const primaryRoute = json.routes?.[0];
  if (!primaryRoute) {
    throw new GoogleMapsProxyError(
      'No road route could be calculated between the selected Kandy locations.',
      404,
      'ROUTE_NOT_FOUND'
    );
  }

  const totalDistanceMeters = primaryRoute.distanceMeters ?? 0;
  const totalDurationSeconds = parseGoogleDurationSeconds(primaryRoute.duration);

  const legs: ComputedRouteLeg[] = (primaryRoute.legs ?? []).map((leg, idx) => {
    const dist = leg.distanceMeters ?? 0;
    const dur = parseGoogleDurationSeconds(leg.duration);
    const steps: ComputedRouteStep[] = (leg.steps ?? [])
      .filter((s) => Boolean(s.navigationInstruction?.instructions))
      .slice(0, 12)
      .map((s) => ({
        instruction: s.navigationInstruction!.instructions!.trim(),
        distanceMeters: s.distanceMeters ?? 0,
        durationSeconds: parseGoogleDurationSeconds(s.staticDuration),
      }));
    return {
      legIndex: idx,
      distanceMeters: dist,
      distanceKm: Math.round((dist / 1000) * 100) / 100,
      durationSeconds: dur,
      durationMinutes: Math.max(1, Math.round(dur / 60)),
      steps,
    };
  });

  return {
    totalDistanceMeters,
    totalDistanceKm: Math.round((totalDistanceMeters / 1000) * 100) / 100,
    totalDurationSeconds,
    totalDurationMinutes: Math.max(1, Math.round(totalDurationSeconds / 60)),
    optimizedIntermediateWaypointIndex: primaryRoute.optimizedIntermediateWaypointIndex,
    legs,
    travelMode,
    routeSource: 'verified_map_route',
    fetchedAt,
  };
}
