import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp, validateExtractionPayload } from '../../server';
import { TRANSLATIONS } from '../../src/data/mockData';

function makeJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function withServer(
  options: Parameters<typeof createApp>[0] & { withGoogleKey?: boolean },
  fn: (baseUrl: string) => Promise<void>
) {
  const prevMapsKey = process.env.GOOGLE_MAPS_API_KEY;
  const prevViteMapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY;
  const prevEnableGoogle = process.env.ENABLE_GOOGLE_MAPS;

  if (options.withGoogleKey) {
    process.env.GOOGLE_MAPS_API_KEY = 'test-server-key-never-exposed';
    process.env.ENABLE_GOOGLE_MAPS = 'true';
  } else {
    delete process.env.GOOGLE_MAPS_API_KEY;
    delete process.env.VITE_GOOGLE_MAPS_API_KEY;
    process.env.ENABLE_GOOGLE_MAPS = 'false';
  }

  const app = createApp(options);
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevMapsKey === undefined) delete process.env.GOOGLE_MAPS_API_KEY;
    else process.env.GOOGLE_MAPS_API_KEY = prevMapsKey;
    if (prevViteMapsKey === undefined) delete process.env.VITE_GOOGLE_MAPS_API_KEY;
    else process.env.VITE_GOOGLE_MAPS_API_KEY = prevViteMapsKey;
    if (prevEnableGoogle === undefined) delete process.env.ENABLE_GOOGLE_MAPS;
    else process.env.ENABLE_GOOGLE_MAPS = prevEnableGoogle;
  }
}

test('Zero-cost default mode: works completely without GOOGLE_MAPS_API_KEY', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.ok, true);
    assert.equal(body.zeroCostMode, true);
    assert.equal(body.googleMapsEnabled, false);
    assert.equal(body.discoveryProvider, 'osm_overpass');
    assert.equal(body.routingProvider, 'osrm_public');
  });
});

test('Zero-cost OSM discovery & graceful fallback when Overpass is unavailable or in demo mode', async () => {
  const mockOverpassFetch: typeof fetch = async () =>
    makeJsonResponse({
      elements: [
        {
          type: 'node',
          id: 123456,
          lat: 7.2915,
          lon: 80.6355,
          tags: {
            name: 'Kandy Central Greengrocer',
            shop: 'greengrocer',
            'addr:street': 'Colombo Street',
          },
        },
        {
          type: 'node',
          id: 123456, // duplicate element should deduplicate
          lat: 7.2915,
          lon: 80.6355,
          tags: { name: 'Kandy Central Greengrocer Duplicate', shop: 'greengrocer' },
        },
      ],
    });

  await withServer({ fetchImpl: mockOverpassFetch }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/shops/discover?originLocation=Kandy+City+Centre`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      shops: Array<{ placeId: string; source: string }>;
      attribution: string;
      provider: string;
    };
    assert.equal(data.provider, 'osm_overpass');
    assert.equal(data.attribution, '© OpenStreetMap contributors');
    assert.equal(data.shops.length, 1);
    assert.equal(data.shops[0].source, 'osm_live');
  });

  // Failing Overpass -> graceful HTTP 200 fallback to local/registered suppliers
  const failingFetch: typeof fetch = async () => makeJsonResponse({ error: 'busy' }, 503);
  await withServer({ fetchImpl: failingFetch }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/shops/discover?originLocation=Katugastota`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      shops: unknown[];
      fallbackUsed: boolean;
      provider: string;
    };
    assert.equal(data.fallbackUsed, true);
    assert.equal(data.provider, 'local_registry');
    assert.deepEqual(data.shops, []);
  });

  // Explicit zero-cost offline demo mode -> zero external network calls
  let networkCalls = 0;
  const spyFetch: typeof fetch = async () => {
    networkCalls += 1;
    throw new Error('Should not call network in zeroCostDemoMode');
  };
  await withServer({ fetchImpl: spyFetch, zeroCostDemoMode: true }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/shops/discover?originLocation=Kandy+City+Centre`);
    assert.equal(res.status, 200);
    assert.equal(networkCalls, 0);
  });
});

test('Zero-cost OSRM routing & clearly labelled approximate distance fallback', async () => {
  const mockOsrmFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes('/table/v1/')) {
      return makeJsonResponse({
        code: 'Ok',
        distances: [[2150]],
        durations: [[340]],
      });
    }
    return makeJsonResponse({
      code: 'Ok',
      routes: [
        {
          distance: 4800,
          duration: 720,
          geometry: {
            type: 'LineString',
            coordinates: [
              [80.6337, 7.2906],
              [80.6373, 7.2924],
              [80.6337, 7.2906],
            ],
          },
          legs: [
            {
              distance: 2400,
              duration: 360,
              steps: [
                {
                  distance: 1200,
                  name: 'Dalada Veediya',
                  maneuver: { type: 'depart', modifier: 'right' },
                },
              ],
            },
            { distance: 2400, duration: 360, steps: [] },
          ],
        },
      ],
    });
  };

  await withServer({ fetchImpl: mockOsrmFetch, dailyBudgets: { osrmRoutes: 2 } }, async (baseUrl) => {
    const matrixRes = await fetch(`${baseUrl}/api/routes/matrix`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originLocation: 'Kandy City Centre',
        transportMode: 'car',
        destinations: [{ id: 'sup-1', lat: 7.2924, lng: 80.6373 }],
      }),
    });
    assert.equal(matrixRes.status, 200);
    const matrixJson = (await matrixRes.json()) as {
      provider: string;
      entries: Array<{ distanceMeters: number; routeSource: string }>;
    };
    assert.equal(matrixJson.provider, 'osrm_public');
    assert.equal(matrixJson.entries[0].distanceMeters, 2150);
    assert.equal(matrixJson.entries[0].routeSource, 'osm_free_route');

    const routeRes = await fetch(`${baseUrl}/api/routes/compute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originLocation: 'Kandy City Centre',
        transportMode: 'car',
        returnToOrigin: true,
        stops: [{ lat: 7.2924, lng: 80.6373 }],
      }),
    });
    assert.equal(routeRes.status, 200);
    const routeJson = (await routeRes.json()) as {
      routeSource: string;
      totalDistanceMeters: number;
      geometry: Array<{ lat: number; lng: number }>;
    };
    assert.equal(routeJson.routeSource, 'osm_free_route');
    assert.equal(routeJson.totalDistanceMeters, 4800);
    assert.equal(routeJson.geometry.length, 3);

    // 3rd uncached call exceeds OSRM daily budget -> MUST fall back gracefully to HTTP 200 approximate_estimate!
    const fallbackRes = await fetch(`${baseUrl}/api/routes/compute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originLocation: 'Peradeniya Road',
        transportMode: 'walk',
        stops: [{ lat: 7.27, lng: 80.6 }],
      }),
    });
    assert.equal(fallbackRes.status, 200);
    const fallbackJson = (await fallbackRes.json()) as {
      routeSource: string;
      fallbackUsed: boolean;
      approximationNote: string;
    };
    assert.equal(fallbackJson.routeSource, 'approximate_estimate');
    assert.equal(fallbackJson.fallbackUsed, true);
    assert.ok(fallbackJson.approximationNote.length > 10);
  });
});

test('Optional Google Maps mode: exposes flags without leaking keys and enforces Solution ID header', async () => {
  let capturedHeaders: Headers | null = null;
  const mockFetch: typeof fetch = async (_input, init) => {
    capturedHeaders = new Headers(init?.headers);
    return makeJsonResponse({
      places: [
        {
          id: 'ChIJ_place_1',
          displayName: { text: 'Keells Kandy City Centre' },
          formattedAddress: 'Dalada Veediya, Kandy',
          location: { latitude: 7.2924, longitude: 80.6373 },
          primaryType: 'supermarket',
          currentOpeningHours: { openNow: true },
        },
        {
          id: 'ChIJ_place_1',
          displayName: { text: 'Duplicate Place' },
          formattedAddress: 'Dalada Veediya, Kandy',
          location: { latitude: 7.2924, longitude: 80.6373 },
        },
      ],
    });
  };

  await withServer({ fetchImpl: mockFetch, enableGoogleMaps: true, withGoogleKey: true }, async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthBody = (await healthRes.json()) as Record<string, unknown>;
    assert.equal(healthBody.googleMapsEnabled, true);
    assert.equal(JSON.stringify(healthBody).includes('test-server-key-never-exposed'), false);

    // Bad coordinates -> 400
    const badRes = await fetch(`${baseUrl}/api/shops/discover?lat=999&lng=80`);
    assert.equal(badRes.status, 400);

    // Valid request -> deduplicated shops & proper Solution ID header
    const okRes = await fetch(`${baseUrl}/api/shops/discover?originLocation=Kandy+City+Centre`);
    assert.equal(okRes.status, 200);
    const data = (await okRes.json()) as { shops: unknown[]; attribution: string };
    assert.equal(data.shops.length, 1);
    assert.equal(data.attribution, 'Powered by Google Maps');
    assert.equal(
      capturedHeaders?.get('X-Goog-Maps-Solution-ID'),
      'gmp_mcp_codeassist_v1_aistudio'
    );
  });
});

test('Rate limiter enforces configurable per-minute caps on discovery endpoint', async () => {
  const emptyFetch: typeof fetch = async () => makeJsonResponse({ elements: [] });

  await withServer(
    { fetchImpl: emptyFetch, rateLimits: { placesMaxPerMin: 2 } },
    async (baseUrl) => {
      const r1 = await fetch(`${baseUrl}/api/shops/discover?originLocation=Katugastota`);
      assert.equal(r1.status, 200);
      const r2 = await fetch(`${baseUrl}/api/shops/discover?originLocation=Katugastota&refresh=true`);
      assert.equal(r2.status, 200);
      const r3 = await fetch(`${baseUrl}/api/shops/discover?originLocation=Katugastota&refresh=true`);
      assert.equal(r3.status, 429);
      const body3 = (await r3.json()) as { code: string };
      assert.equal(body3.code, 'RATE_LIMIT_EXCEEDED');
    }
  );
});

test('POST /api/extract-list validates payloads and validateExtractionPayload enforces confirmation on receipts', async () => {
  await withServer({}, async (baseUrl) => {
    const emptyRes = await fetch(`${baseUrl}/api/extract-list`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(emptyRes.status, 400);

    const badMime = await fetch(`${baseUrl}/api/extract-list`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: 'AAAA', mimeType: 'application/pdf' }),
    });
    assert.equal(badMime.status, 400);
  });

  const validated = validateExtractionPayload(
    {
      isValidGroceryImage: true,
      documentType: 'printed_receipt',
      detectedLanguages: ['English'],
      receiptStoreName: 'Keells KCC',
      items: [
        {
          rawText: 'PARIPPU 500G 165.00',
          normalizedName: 'Red Mysoor Dhal',
          quantity: 500,
          unit: 'g',
          confidence: 'high',
          needsConfirmation: false,
          lineTotalLkr: 165,
          unitPriceLkr: -99, // invalid price must be stripped
        },
      ],
    },
    'printed_receipt'
  );
  assert.equal(validated.items[0].unit, '500g');
  assert.equal(validated.items[0].quantity, 1);
  assert.equal(validated.items[0].lineTotalLkr, 165);
  assert.equal(validated.items[0].unitPriceLkr, undefined);
  assert.equal(validated.items[0].needsConfirmation, true);
});

test('Firestore security rules enforce default-deny, merchant/supplier role checks, and confirmed-only shopPrices', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  assert.ok(rules.includes('function isRegisteredMerchant()'), 'Must verify registered merchant profile');
  assert.ok(rules.includes('request.resource.data.verifiedMerchant == false'), 'Must block self-escalation of verifiedMerchant');
  assert.ok(rules.includes('match /supplierProfiles/{supplierId}'), 'Must define supplierProfiles collection rules');
  assert.ok(rules.includes('request.resource.data.verifiedSupplier == false'), 'Must block self-escalation of verifiedSupplier');
  assert.ok(rules.includes('function isValidSupplierProfile(data)'), 'Must validate supplier profile fields and lat/lng bounds');
  assert.ok(rules.includes('data.userConfirmed == true'), 'shopPrices writes must require explicit userConfirmed == true');
  assert.ok(rules.includes("sourceVal == 'merchant_reported' && isRegisteredMerchant()"), 'merchant_reported prices must require registered merchant');
  assert.ok(rules.includes("sourceVal == 'verified' && isAdmin()"), 'verified tier must be admin-only');
  assert.ok(rules.includes('allow read, write: if false;'), 'Default deny catch-all must be present');
});

test('validateExtractionPayload preserves uncertain handwritten items on contradictory flag while rejecting empty non-grocery images', () => {
  const uncertainHandwritten = validateExtractionPayload(
    {
      isValidGroceryImage: false,
      documentType: 'handwritten_list',
      detectedLanguages: ['Sinhala'],
      items: [
        {
          rawText: 'පොල් 2',
          normalizedName: 'Fresh Coconut',
          quantity: 2,
          unit: 'pcs',
          confidence: 'medium',
          needsConfirmation: false,
        },
      ],
    },
    'handwritten_list'
  );
  assert.equal(uncertainHandwritten.isValidGroceryImage, true);
  assert.equal(uncertainHandwritten.items.length, 1);
  assert.equal(uncertainHandwritten.items[0].needsConfirmation, true);
  assert.ok(uncertainHandwritten.warningMessage && uncertainHandwritten.warningMessage.length > 10);

  const genuinelyInvalid = validateExtractionPayload(
    {
      isValidGroceryImage: false,
      documentType: 'other',
      detectedLanguages: [],
      warningMessage: 'This photo does not show a grocery list.',
      items: [],
    },
    'handwritten_list'
  );
  assert.equal(genuinelyInvalid.isValidGroceryImage, false);
  assert.equal(genuinelyInvalid.items.length, 0);
});

test('Multilingual microphone permission guidance keys exist for English, Sinhala, and Tamil', () => {
  const requiredKeys = [
    'micReminder',
    'micBlockedTitle',
    'micDeniedSteps',
    'micEmbeddedTitle',
    'micEmbeddedNote',
    'micEmbeddedCheckSettings',
    'micRetryButton',
    'micRetryStillBlocked',
    'micNoSpeech',
    'micHardwareIssue',
    'micNetworkIssue',
    'micUnsupported',
    'micManualFallbackHint',
  ] as const;

  for (const lang of ['en', 'si', 'ta'] as const) {
    for (const key of requiredKeys) {
      const value = TRANSLATIONS[lang][key];
      assert.equal(typeof value, 'string', `Missing ${lang}.${key}`);
      assert.ok(value.trim().length > 5, `Empty ${lang}.${key}`);
      assert.equal(value.toLowerCase().includes('not-allowed'), false, `Raw technical code found in ${lang}.${key}`);
    }
    assert.ok(
      TRANSLATIONS[lang].micDeniedSteps.includes('Browser Site Settings → Microphone → Allow'),
      `${lang}.micDeniedSteps must guide users to Browser Site Settings → Microphone → Allow`
    );
  }
});
