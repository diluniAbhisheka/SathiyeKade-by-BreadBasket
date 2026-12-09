import {
  ComputedRouteClient,
  DiscoveredPlaceShop,
  LatLngPoint,
  RouteMatrixEntryClient,
  TransportMode,
} from '../types';

export interface DiscoverShopsResponse {
  shops: DiscoveredPlaceShop[];
  attribution: string;
  provider?: string;
  fallbackUsed?: boolean;
  fallbackReason?: string;
  fetchedAt: string;
  originCenter: LatLngPoint;
  cached?: boolean;
}

export interface RouteMatrixResponse {
  entries: RouteMatrixEntryClient[];
  travelMode: 'DRIVE' | 'WALK';
  routeSource?: 'verified_map_route' | 'osm_free_route' | 'approximate_estimate';
  provider?: 'google_routes' | 'osrm_public' | 'approximate_haversine';
  attribution?: string;
  approximationNote?: string;
  fallbackUsed?: boolean;
  fallbackReason?: string;
  origin: LatLngPoint;
  fetchedAt: string;
  cached?: boolean;
}

export class MapsClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly isQuotaError: boolean;

  constructor(message: string, status: number, code: string, isQuotaError = false) {
    super(message);
    this.name = 'MapsClientError';
    this.status = status;
    this.code = code;
    this.isQuotaError = isQuotaError;
  }
}

// Latch failed request keys on 429/403/400 so reactive effects never spam-retry external APIs
const latchedFailures = new Map<string, MapsClientError>();
const inflightRequests = new Map<string, Promise<unknown>>();

function notifyQuotaIfNeeded(status: number, code?: string, isQuotaError?: boolean) {
  const isRealQuota =
    isQuotaError === true ||
    (status === 429 && (code === 'MAPS_QUOTA_EXCEEDED' || code === 'RESOURCE_EXHAUSTED'));
  if (isRealQuota && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

export function clearMapsClientErrorLatch() {
  latchedFailures.clear();
}

export async function fetchDiscoveredKandyShops(params: {
  originLocation: string;
  coords?: LatLngPoint;
  radiusMeters?: number;
  query?: string;
  forceRefresh?: boolean;
}): Promise<DiscoverShopsResponse> {
  const searchParams = new URLSearchParams();
  if (params.originLocation) searchParams.set('originLocation', params.originLocation);
  if (params.coords) {
    searchParams.set('lat', String(params.coords.lat));
    searchParams.set('lng', String(params.coords.lng));
  }
  if (params.radiusMeters) searchParams.set('radiusMeters', String(params.radiusMeters));
  if (params.query) searchParams.set('query', params.query);
  if (params.forceRefresh) searchParams.set('refresh', 'true');

  const key = `discover:${searchParams.toString()}`;

  if (params.forceRefresh) {
    latchedFailures.delete(key);
  } else if (latchedFailures.has(key)) {
    throw latchedFailures.get(key)!;
  }

  if (inflightRequests.has(key)) {
    return inflightRequests.get(key) as Promise<DiscoverShopsResponse>;
  }

  const reqPromise = (async () => {
    const res = await fetch(`/api/shops/discover?${searchParams.toString()}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const code = typeof data.code === 'string' ? data.code : 'MAPS_UPSTREAM_ERROR';
      const isQuota = Boolean(data.isQuotaError) || code === 'MAPS_QUOTA_EXCEEDED';
      notifyQuotaIfNeeded(res.status, code, isQuota);
      const err = new MapsClientError(
        typeof data.error === 'string' ? data.error : 'Unable to discover nearby Kandy shops.',
        res.status,
        code,
        isQuota
      );
      if (res.status === 429 || res.status === 403 || res.status === 400) {
        latchedFailures.set(key, err);
      }
      throw err;
    }
    return {
      shops: Array.isArray(data.shops) ? (data.shops as DiscoveredPlaceShop[]) : [],
      attribution:
        typeof data.attribution === 'string' ? data.attribution : '© OpenStreetMap contributors',
      provider: typeof data.provider === 'string' ? data.provider : 'osm_overpass',
      fallbackUsed: Boolean(data.fallbackUsed),
      fallbackReason: typeof data.fallbackReason === 'string' ? data.fallbackReason : undefined,
      fetchedAt: typeof data.fetchedAt === 'string' ? data.fetchedAt : new Date().toISOString(),
      originCenter: data.originCenter || { lat: 7.2924, lng: 80.6373 },
      cached: Boolean(data.cached),
    };
  })();

  inflightRequests.set(key, reqPromise);
  try {
    return await reqPromise;
  } finally {
    inflightRequests.delete(key);
  }
}

export async function fetchRouteMatrix(params: {
  originLocation: string;
  origin?: LatLngPoint;
  destinations: Array<{ id: string; lat: number; lng: number }>;
  transportMode: TransportMode;
}): Promise<RouteMatrixResponse> {
  if (params.destinations.length === 0) {
    return {
      entries: [],
      travelMode: params.transportMode === 'walk' ? 'WALK' : 'DRIVE',
      routeSource: 'approximate_estimate',
      provider: 'approximate_haversine',
      origin: params.origin || { lat: 7.2924, lng: 80.6373 },
      fetchedAt: new Date().toISOString(),
    };
  }

  const key = `matrix:${params.originLocation}:${params.transportMode}:${params.destinations
    .map((d) => d.id)
    .sort()
    .join(',')}`;

  if (latchedFailures.has(key)) {
    throw latchedFailures.get(key)!;
  }
  if (inflightRequests.has(key)) {
    return inflightRequests.get(key) as Promise<RouteMatrixResponse>;
  }

  const reqPromise = (async () => {
    const res = await fetch('/api/routes/matrix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const code = typeof data.code === 'string' ? data.code : 'MAPS_UPSTREAM_ERROR';
      const isQuota = Boolean(data.isQuotaError) || code === 'MAPS_QUOTA_EXCEEDED';
      notifyQuotaIfNeeded(res.status, code, isQuota);
      const err = new MapsClientError(
        typeof data.error === 'string' ? data.error : 'Unable to compute road distances.',
        res.status,
        code,
        isQuota
      );
      if (res.status === 429 || res.status === 403 || res.status === 400) {
        latchedFailures.set(key, err);
      }
      throw err;
    }
    return {
      entries: Array.isArray(data.entries) ? (data.entries as RouteMatrixEntryClient[]) : [],
      travelMode: data.travelMode === 'WALK' ? ('WALK' as const) : ('DRIVE' as const),
      routeSource: data.routeSource,
      provider: data.provider,
      attribution: typeof data.attribution === 'string' ? data.attribution : undefined,
      approximationNote:
        typeof data.approximationNote === 'string' ? data.approximationNote : undefined,
      fallbackUsed: Boolean(data.fallbackUsed),
      fallbackReason: typeof data.fallbackReason === 'string' ? data.fallbackReason : undefined,
      origin: data.origin || { lat: 7.2924, lng: 80.6373 },
      fetchedAt: typeof data.fetchedAt === 'string' ? data.fetchedAt : new Date().toISOString(),
      cached: Boolean(data.cached),
    };
  })();

  inflightRequests.set(key, reqPromise);
  try {
    return await reqPromise;
  } finally {
    inflightRequests.delete(key);
  }
}

export async function fetchComputedMultiStopRoute(params: {
  originLocation: string;
  origin?: LatLngPoint;
  stops: LatLngPoint[];
  returnToOrigin?: boolean;
  transportMode: TransportMode;
  optimizeWaypointOrder?: boolean;
}): Promise<ComputedRouteClient> {
  const key = `route:${params.originLocation}:${params.transportMode}:${params.stops
    .map((s) => `${s.lat.toFixed(4)},${s.lng.toFixed(4)}`)
    .join('->')}`;

  if (latchedFailures.has(key)) {
    throw latchedFailures.get(key)!;
  }
  if (inflightRequests.has(key)) {
    return inflightRequests.get(key) as Promise<ComputedRouteClient>;
  }

  const reqPromise = (async () => {
    const res = await fetch('/api/routes/compute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const code = typeof data.code === 'string' ? data.code : 'MAPS_UPSTREAM_ERROR';
      const isQuota = Boolean(data.isQuotaError) || code === 'MAPS_QUOTA_EXCEEDED';
      notifyQuotaIfNeeded(res.status, code, isQuota);
      const err = new MapsClientError(
        typeof data.error === 'string' ? data.error : 'Unable to compute route directions.',
        res.status,
        code,
        isQuota
      );
      if (res.status === 429 || res.status === 403 || res.status === 400) {
        latchedFailures.set(key, err);
      }
      throw err;
    }
    return data as ComputedRouteClient;
  })();

  inflightRequests.set(key, reqPromise);
  try {
    return await reqPromise;
  } finally {
    inflightRequests.delete(key);
  }
}
