/**
 * Zero-cost OpenStreetMap discovery, free-tier OSRM routing, and clearly labelled
 * approximate Kandy distance calculations.
 *
 * Design principles:
 * - Zero paid API keys or billing accounts required.
 * - Respects public OSM / OSRM usage policies (short timeouts, polite User-Agent,
 *   bounded payload sizes, and caller-side caching + rate/daily limits).
 * - Never fabricates shop locations or disguises approximate distances as live routes.
 * - Validates any custom OSRM_BASE_URL against SSRF private/loopback targets.
 */

import type {
  ComputedRouteLeg,
  ComputedRouteStep,
  LatLng,
} from './googleMapsService.ts';

const DEFAULT_OSRM_BASE_URL = 'https://router.project-osrm.org';
const DEFAULT_OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const POLITE_USER_AGENT = 'SathiyeKade-Kandy/1.0 (DevFest-Sri-Lanka-2026; zero-cost-osm-client)';

// Kandy hilly terrain road winding multiplier (straight-line -> approximate road km)
export const KANDY_ROAD_TORTUOSITY_FACTOR = 1.32;

// Realistic Kandy urban average speeds (km/h) for approximate fallback travel times
export const KANDY_APPROX_SPEED_KMH: Record<'car' | 'tuktuk' | 'walk', number> = {
  car: 22,
  tuktuk: 20,
  walk: 4.8,
};

export interface OsmDiscoveredShop {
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
  osmUri: string;
  source: 'osm_live';
  fetchedAt: string;
}

export interface UnifiedRouteMatrixEntry {
  destinationId: string;
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  durationMinutes: number;
  condition: string;
  routeSource: 'verified_map_route' | 'osm_free_route' | 'approximate_estimate';
}

export interface UnifiedComputedRouteResult {
  totalDistanceMeters: number;
  totalDistanceKm: number;
  totalDurationSeconds: number;
  totalDurationMinutes: number;
  optimizedIntermediateWaypointIndex?: number[];
  legs: ComputedRouteLeg[];
  geometry?: LatLng[];
  travelMode: 'DRIVE' | 'WALK';
  routeSource: 'verified_map_route' | 'osm_free_route' | 'approximate_estimate';
  provider: 'google_routes' | 'osrm_public' | 'approximate_haversine';
  attribution: string;
  approximationNote?: string;
  fallbackUsed?: boolean;
  fallbackReason?: string;
  fetchedAt: string;
}

/**
 * Validates that a routing service base URL uses public HTTPS and does not target
 * loopback, link-local metadata, or private RFC1918 networks (SSRF protection).
 */
export function validateSafePublicBaseUrl(rawUrl: string | undefined, fallbackUrl: string): string {
  const candidate = (rawUrl || '').trim();
  if (!candidate) return fallbackUrl;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Invalid routing service URL format.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Custom routing service URL must use HTTPS.');
  }

  const host = parsed.hostname.toLowerCase();
  const isBlockedHost =
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^fc00:/i.test(host) ||
    /^fd/i.test(host) ||
    /^fe80:/i.test(host);

  if (isBlockedHost) {
    throw new Error('Blocked private or loopback host in routing service URL.');
  }

  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

export function getOsrmBaseUrl(): string {
  return validateSafePublicBaseUrl(process.env.OSRM_BASE_URL, DEFAULT_OSRM_BASE_URL);
}

/**
 * Standard great-circle Haversine distance in kilometers.
 */
export function calculateHaversineKm(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371.0088;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Builds clearly labelled approximate road distances and travel times using
 * Haversine × Kandy road tortuosity factor whenever external routing is unavailable
 * or running in offline zero-cost demonstration mode.
 */
export function buildApproximateRouteMatrix(params: {
  origin: LatLng;
  destinations: Array<{ id: string; location: LatLng }>;
  transportMode: 'car' | 'tuktuk' | 'walk';
  fallbackReason?: string;
}): {
  entries: UnifiedRouteMatrixEntry[];
  travelMode: 'DRIVE' | 'WALK';
  routeSource: 'approximate_estimate';
  provider: 'approximate_haversine';
  attribution: string;
  approximationNote: string;
  fallbackUsed: true;
  fallbackReason?: string;
  fetchedAt: string;
} {
  const speedKmh = KANDY_APPROX_SPEED_KMH[params.transportMode] ?? 22;
  const travelMode: 'DRIVE' | 'WALK' = params.transportMode === 'walk' ? 'WALK' : 'DRIVE';
  const fetchedAt = new Date().toISOString();

  const entries: UnifiedRouteMatrixEntry[] = params.destinations.slice(0, 20).map((dest) => {
    const straightKm = calculateHaversineKm(params.origin, dest.location);
    const approxRoadKm = Math.max(0.15, Math.round(straightKm * KANDY_ROAD_TORTUOSITY_FACTOR * 100) / 100);
    const distanceMeters = Math.round(approxRoadKm * 1000);
    const durationSeconds = Math.max(60, Math.round((approxRoadKm / speedKmh) * 3600));
    const durationMinutes = Math.max(1, Math.round(durationSeconds / 60));

    return {
      destinationId: dest.id,
      distanceMeters,
      distanceKm: approxRoadKm,
      durationSeconds,
      durationMinutes,
      condition: 'APPROXIMATE_ESTIMATE',
      routeSource: 'approximate_estimate',
    };
  });

  return {
    entries,
    travelMode,
    routeSource: 'approximate_estimate',
    provider: 'approximate_haversine',
    attribution: 'Approximate distance (Haversine × 1.32 Kandy road factor)',
    approximationNote:
      'Approximate road distance calculated locally from coordinates (straight-line × 1.32 Kandy terrain factor). Actual road turns and traffic may vary.',
    fallbackUsed: true,
    fallbackReason: params.fallbackReason,
    fetchedAt,
  };
}

/**
 * Builds a clearly labelled approximate single- or multi-stop trip breakdown
 * when OSRM / optional routing is unavailable or in zero-cost offline mode.
 */
export function buildApproximateMultiStopRoute(params: {
  origin: LatLng;
  stops: LatLng[];
  returnToOrigin?: boolean;
  transportMode: 'car' | 'tuktuk' | 'walk';
  fallbackReason?: string;
}): UnifiedComputedRouteResult {
  const speedKmh = KANDY_APPROX_SPEED_KMH[params.transportMode] ?? 22;
  const travelMode: 'DRIVE' | 'WALK' = params.transportMode === 'walk' ? 'WALK' : 'DRIVE';
  const returnToOrigin = params.returnToOrigin !== false;
  const waypoints: LatLng[] = returnToOrigin
    ? [params.origin, ...params.stops, params.origin]
    : [params.origin, ...params.stops];

  const legs: ComputedRouteLeg[] = [];
  let totalDistanceMeters = 0;
  let totalDurationSeconds = 0;

  for (let i = 0; i < waypoints.length - 1; i++) {
    const from = waypoints[i];
    const to = waypoints[i + 1];
    const straightKm = calculateHaversineKm(from, to);
    const approxKm = Math.max(0.15, Math.round(straightKm * KANDY_ROAD_TORTUOSITY_FACTOR * 100) / 100);
    const distMeters = Math.round(approxKm * 1000);
    const durSeconds = Math.max(60, Math.round((approxKm / speedKmh) * 3600));
    const durMinutes = Math.max(1, Math.round(durSeconds / 60));

    totalDistanceMeters += distMeters;
    totalDurationSeconds += durSeconds;

    const legLabel =
      returnToOrigin && i === waypoints.length - 2
        ? 'Approximate return leg back to starting area'
        : `Approximate road leg to stop ${i + 1}`;

    legs.push({
      legIndex: i,
      distanceMeters: distMeters,
      distanceKm: approxKm,
      durationSeconds: durSeconds,
      durationMinutes: durMinutes,
      steps: [
        {
          instruction: `${legLabel} (~${approxKm.toFixed(1)} km est.)`,
          distanceMeters: distMeters,
          durationSeconds: durSeconds,
        },
      ],
    });
  }

  return {
    totalDistanceMeters,
    totalDistanceKm: Math.round((totalDistanceMeters / 1000) * 100) / 100,
    totalDurationSeconds,
    totalDurationMinutes: Math.max(1, Math.round(totalDurationSeconds / 60)),
    legs,
    geometry: waypoints,
    travelMode,
    routeSource: 'approximate_estimate',
    provider: 'approximate_haversine',
    attribution: 'Approximate distance (Haversine × 1.32 Kandy road factor)',
    approximationNote:
      'Live road routing is unavailable or disabled in zero-cost demo mode. Distances and times are clearly labelled local approximations.',
    fallbackUsed: true,
    fallbackReason: params.fallbackReason,
    fetchedAt: new Date().toISOString(),
  };
}

async function fetchWithTimeout(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs = 4500
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Free-tier OSRM Table API call for road distance/duration matrix from origin to candidate shops.
 */
export async function computeOsrmRouteMatrix(params: {
  origin: LatLng;
  destinations: Array<{ id: string; location: LatLng }>;
  transportMode: 'car' | 'tuktuk' | 'walk';
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<{
  entries: UnifiedRouteMatrixEntry[];
  travelMode: 'DRIVE' | 'WALK';
  routeSource: 'osm_free_route';
  provider: 'osrm_public';
  attribution: string;
  fetchedAt: string;
}> {
  const destinations = params.destinations.slice(0, 20);
  const travelMode: 'DRIVE' | 'WALK' = params.transportMode === 'walk' ? 'WALK' : 'DRIVE';
  const fetchedAt = new Date().toISOString();

  if (destinations.length === 0) {
    return {
      entries: [],
      travelMode,
      routeSource: 'osm_free_route',
      provider: 'osrm_public',
      attribution: 'Routing via OSRM · Map data © OpenStreetMap contributors',
      fetchedAt,
    };
  }

  const baseUrl = getOsrmBaseUrl();
  const profile = travelMode === 'WALK' ? 'foot' : 'driving';
  const coords = [
    `${params.origin.lng.toFixed(6)},${params.origin.lat.toFixed(6)}`,
    ...destinations.map((d) => `${d.location.lng.toFixed(6)},${d.location.lat.toFixed(6)}`),
  ].join(';');

  const destIndices = destinations.map((_, i) => i + 1).join(';');
  const url = `${baseUrl}/table/v1/${profile}/${coords}?sources=0&destinations=${destIndices}&annotations=distance,duration`;

  const fetchFn = params.fetchImpl ?? fetch;
  const res = await fetchWithTimeout(
    fetchFn,
    url,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': POLITE_USER_AGENT,
      },
    },
    params.timeoutMs ?? 4500
  );

  if (!res.ok) {
    throw new Error(`OSRM matrix upstream error (HTTP ${res.status})`);
  }

  const json = (await res.json()) as {
    code?: string;
    distances?: Array<Array<number | null>>;
    durations?: Array<Array<number | null>>;
  };

  if (json.code !== 'Ok' || !Array.isArray(json.distances?.[0]) || !Array.isArray(json.durations?.[0])) {
    throw new Error(`OSRM matrix returned status: ${json.code || 'UNKNOWN'}`);
  }

  const distRow = json.distances[0];
  const durRow = json.durations[0];
  const entries: UnifiedRouteMatrixEntry[] = [];

  for (let i = 0; i < destinations.length; i++) {
    const rawDist = distRow[i];
    const rawDur = durRow[i];
    if (typeof rawDist !== 'number' || typeof rawDur !== 'number' || !Number.isFinite(rawDist) || !Number.isFinite(rawDur)) {
      continue;
    }
    const distanceMeters = Math.max(50, Math.round(rawDist));
    // OSRM driving durations can be slightly optimistic on hilly Kandy roads; tuktuk adds ~15% buffer
    const tuktukMultiplier = params.transportMode === 'tuktuk' ? 1.15 : 1.0;
    const durationSeconds = Math.max(60, Math.round(rawDur * tuktukMultiplier));

    entries.push({
      destinationId: destinations[i].id,
      distanceMeters,
      distanceKm: Math.round((distanceMeters / 1000) * 100) / 100,
      durationSeconds,
      durationMinutes: Math.max(1, Math.round(durationSeconds / 60)),
      condition: 'ROUTE_EXISTS',
      routeSource: 'osm_free_route',
    });
  }

  if (entries.length === 0) {
    throw new Error('OSRM matrix returned zero routable destinations.');
  }

  return {
    entries,
    travelMode,
    routeSource: 'osm_free_route',
    provider: 'osrm_public',
    attribution: 'Routing via OSRM · Map data © OpenStreetMap contributors',
    fetchedAt,
  };
}

function formatOsrmStepInstruction(step: {
  name?: string;
  maneuver?: { type?: string; modifier?: string };
}): string {
  const type = step.maneuver?.type || 'continue';
  const modifier = step.maneuver?.modifier ? ` ${step.maneuver.modifier}` : '';
  const road = step.name && step.name.trim().length > 0 ? ` onto ${step.name.trim()}` : '';
  if (type === 'depart') return `Start${modifier}${road}`;
  if (type === 'arrive') return `Arrive at destination${road}`;
  if (type === 'roundabout' || type === 'rotary') return `Take roundabout${modifier}${road}`;
  if (type === 'turn') return `Turn${modifier}${road}`;
  return `${type.charAt(0).toUpperCase() + type.slice(1)}${modifier}${road}`;
}

/**
 * Free-tier OSRM Directions API call for single-shop or multi-shop routes with GeoJSON road geometry.
 */
export async function computeOsrmMultiStopRoute(params: {
  origin: LatLng;
  stops: LatLng[];
  returnToOrigin?: boolean;
  transportMode: 'car' | 'tuktuk' | 'walk';
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<UnifiedComputedRouteResult> {
  const travelMode: 'DRIVE' | 'WALK' = params.transportMode === 'walk' ? 'WALK' : 'DRIVE';
  const returnToOrigin = params.returnToOrigin !== false;
  const waypoints: LatLng[] = returnToOrigin
    ? [params.origin, ...params.stops, params.origin]
    : [params.origin, ...params.stops];

  const baseUrl = getOsrmBaseUrl();
  const profile = travelMode === 'WALK' ? 'foot' : 'driving';
  const coordStr = waypoints.map((w) => `${w.lng.toFixed(6)},${w.lat.toFixed(6)}`).join(';');
  const url = `${baseUrl}/route/v1/${profile}/${coordStr}?overview=full&geometries=geojson&steps=true`;

  const fetchFn = params.fetchImpl ?? fetch;
  const res = await fetchWithTimeout(
    fetchFn,
    url,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': POLITE_USER_AGENT,
      },
    },
    params.timeoutMs ?? 5000
  );

  if (!res.ok) {
    throw new Error(`OSRM route upstream error (HTTP ${res.status})`);
  }

  const json = (await res.json()) as {
    code?: string;
    routes?: Array<{
      distance?: number;
      duration?: number;
      geometry?: { type?: string; coordinates?: Array<[number, number]> };
      legs?: Array<{
        distance?: number;
        duration?: number;
        steps?: Array<{
          name?: string;
          distance?: number;
          duration?: number;
          maneuver?: { type?: string; modifier?: string };
        }>;
      }>;
    }>;
  };

  const primary = json.routes?.[0];
  if (json.code !== 'Ok' || !primary) {
    throw new Error(`OSRM route returned status: ${json.code || 'NO_ROUTE'}`);
  }

  const tuktukMultiplier = params.transportMode === 'tuktuk' ? 1.15 : 1.0;
  const totalDistanceMeters = Math.max(50, Math.round(primary.distance ?? 0));
  const totalDurationSeconds = Math.max(60, Math.round((primary.duration ?? 0) * tuktukMultiplier));

  const legs: ComputedRouteLeg[] = (primary.legs ?? []).map((leg, idx) => {
    const dist = Math.max(50, Math.round(leg.distance ?? 0));
    const dur = Math.max(60, Math.round((leg.duration ?? 0) * tuktukMultiplier));
    const steps: ComputedRouteStep[] = (leg.steps ?? [])
      .filter((s) => (s.distance ?? 0) > 5 || s.maneuver?.type === 'arrive')
      .slice(0, 12)
      .map((s) => ({
        instruction: formatOsrmStepInstruction(s),
        distanceMeters: Math.round(s.distance ?? 0),
        durationSeconds: Math.round((s.duration ?? 0) * tuktukMultiplier),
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

  const geometry: LatLng[] | undefined = Array.isArray(primary.geometry?.coordinates)
    ? primary.geometry.coordinates
        .filter((pair) => Array.isArray(pair) && pair.length >= 2)
        .map(([lng, lat]) => ({ lat, lng }))
    : undefined;

  return {
    totalDistanceMeters,
    totalDistanceKm: Math.round((totalDistanceMeters / 1000) * 100) / 100,
    totalDurationSeconds,
    totalDurationMinutes: Math.max(1, Math.round(totalDurationSeconds / 60)),
    legs,
    geometry,
    travelMode,
    routeSource: 'osm_free_route',
    provider: 'osrm_public',
    attribution: 'Routing via OSRM · Map data © OpenStreetMap contributors',
    fetchedAt: new Date().toISOString(),
  };
}

function classifyOsmPrimaryType(tags: Record<string, string | undefined>): {
  primaryType: string;
  primaryTypeLabel: string;
  types: string[];
} {
  if (tags.amenity === 'marketplace') {
    return { primaryType: 'market', primaryTypeLabel: 'Public Market', types: ['market', 'osm_marketplace'] };
  }
  if (tags.shop === 'supermarket') {
    return { primaryType: 'supermarket', primaryTypeLabel: 'Supermarket', types: ['supermarket', 'grocery_store'] };
  }
  if (tags.shop === 'greengrocer' || tags.shop === 'farm') {
    return { primaryType: 'farm_produce', primaryTypeLabel: 'Fresh Produce / Farm', types: ['greengrocer', 'produce'] };
  }
  return { primaryType: 'grocery_store', primaryTypeLabel: 'Neighborhood Kade', types: ['grocery_store', 'convenience'] };
}

/**
 * Free OpenStreetMap Overpass API discovery for real Kandy grocery shops, supermarkets,
 * greengrocers, farm stalls, and public markets.
 */
export async function discoverOsmKandyShops(params: {
  center: LatLng;
  radiusMeters: number;
  query?: string;
  maxResults?: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<{
  shops: OsmDiscoveredShop[];
  attribution: string;
  provider: 'osm_overpass';
  fetchedAt: string;
}> {
  const radius = Math.max(500, Math.min(8000, Math.round(params.radiusMeters || 4000)));
  const maxResults = Math.max(1, Math.min(20, params.maxResults || 15));
  const fetchedAt = new Date().toISOString();
  const overpassUrl = validateSafePublicBaseUrl(process.env.OSM_OVERPASS_URL, DEFAULT_OVERPASS_URL);

  const ql = `[out:json][timeout:6];(node["shop"~"^(supermarket|convenience|greengrocer|farm|general)$"](around:${radius},${params.center.lat.toFixed(5)},${params.center.lng.toFixed(5)});way["shop"~"^(supermarket|convenience|greengrocer|farm)$"](around:${radius},${params.center.lat.toFixed(5)},${params.center.lng.toFixed(5)});node["amenity"="marketplace"](around:${radius},${params.center.lat.toFixed(5)},${params.center.lng.toFixed(5)});way["amenity"="marketplace"](around:${radius},${params.center.lat.toFixed(5)},${params.center.lng.toFixed(5)}););out center 30;`;

  const fetchFn = params.fetchImpl ?? fetch;
  const res = await fetchWithTimeout(
    fetchFn,
    overpassUrl,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Accept: 'application/json',
        'User-Agent': POLITE_USER_AGENT,
      },
      body: `data=${encodeURIComponent(ql)}`,
    },
    params.timeoutMs ?? 5500
  );

  if (!res.ok) {
    throw new Error(`OpenStreetMap Overpass upstream error (HTTP ${res.status})`);
  }

  const json = (await res.json()) as {
    elements?: Array<{
      type?: 'node' | 'way' | 'relation';
      id?: number;
      lat?: number;
      lon?: number;
      center?: { lat?: number; lon?: number };
      tags?: Record<string, string | undefined>;
    }>;
  };

  const queryFilter = (params.query || '').trim().toLowerCase();
  const seenIds = new Set<string>();
  const shops: OsmDiscoveredShop[] = [];

  for (const el of json.elements ?? []) {
    const tags = el.tags || {};
    const name = (tags['name:en'] || tags.name || '').trim();
    if (!name || !el.id || !el.type) continue;

    if (queryFilter && !name.toLowerCase().includes(queryFilter)) {
      continue;
    }

    const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
    const lng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      continue;
    }

    const osmId = `osm_${el.type}_${el.id}`;
    if (seenIds.has(osmId)) continue;
    seenIds.add(osmId);

    const addrParts = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'], tags['addr:city'] || 'Kandy']
      .filter((p): p is string => Boolean(p && p.trim().length > 0));
    const address = addrParts.length > 0 ? addrParts.join(', ') : 'Kandy, Sri Lanka';

    const { primaryType, primaryTypeLabel, types } = classifyOsmPrimaryType(tags);
    const osmUri = `https://www.openstreetmap.org/${el.type}/${el.id}`;

    shops.push({
      placeId: osmId,
      name,
      address,
      location: { lat, lng },
      types,
      primaryType,
      primaryTypeLabel,
      businessStatus: 'OPERATIONAL',
      openNow: null,
      weekdayDescriptions: tags.opening_hours ? [`Hours: ${tags.opening_hours}`] : [],
      googleMapsUri: osmUri,
      osmUri,
      source: 'osm_live',
      fetchedAt,
    });

    if (shops.length >= maxResults) break;
  }

  // Sort closest first using Haversine
  shops.sort(
    (a, b) =>
      calculateHaversineKm(params.center, a.location) -
      calculateHaversineKm(params.center, b.location)
  );

  return {
    shops,
    attribution: '© OpenStreetMap contributors',
    provider: 'osm_overpass',
    fetchedAt,
  };
}
