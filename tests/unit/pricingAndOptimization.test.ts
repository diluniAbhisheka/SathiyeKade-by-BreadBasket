import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePackagePrice,
  parsePackageSize,
  getProvenanceMeta,
} from '../../src/utils/priceNormalization';
import { parseShopPricesCsv, SAMPLE_PRICE_CSV } from '../../src/utils/csvPriceImporter';
import {
  buildMergedKandyStores,
  evaluateKandyShoppingPlans,
  getVendorPricesForItem,
} from '../../src/utils/kandyRecommendations';
import { calculateTripSustainability, DEFAULT_SUSTAINABILITY_ASSUMPTIONS } from '../../src/utils/sustainability';
import { deduplicateShopsByPlaceId } from '../../server/googleMapsService';
import {
  buildApproximateMultiStopRoute,
  buildApproximateRouteMatrix,
  calculateHaversineKm,
  validateSafePublicBaseUrl,
} from '../../server/osmRoutingService';
import {
  DiscoveredPlaceShop,
  GroceryItem,
  RouteMatrixEntryClient,
  ShopPriceRecord,
  SupplierProfile,
} from '../../src/types';

test('price normalization: converts Sri Lankan retail packs to canonical base units', () => {
  // 5kg rice bag at Rs. 1,450 -> Rs. 290/kg
  const rice5kg = normalizePackagePrice(1450, '5kg pack', 'kg');
  assert.equal(rice5kg.isValid, true);
  assert.equal(rice5kg.pricePerBaseUnit, 290);
  assert.equal(rice5kg.packageSizeValue, 5);

  // 500g dhal at Rs. 165 -> Rs. 330/kg
  const dhal500g = normalizePackagePrice(165, '500g', 'kg');
  assert.equal(dhal500g.isValid, true);
  assert.equal(dhal500g.pricePerBaseUnit, 330);

  // 250g onions at Rs. 95 -> Rs. 380/kg
  const onions250g = normalizePackagePrice(95, '250 g', 'kg');
  assert.equal(onions250g.isValid, true);
  assert.equal(onions250g.pricePerBaseUnit, 380);

  // 750ml coconut oil at Rs. 600 -> Rs. 800/L
  const oil750ml = normalizePackagePrice(600, '750ml', 'L');
  assert.equal(oil750ml.isValid, true);
  assert.equal(oil750ml.pricePerBaseUnit, 800);

  // 1 dozen eggs at Rs. 540 -> Rs. 45/pcs
  const dozenEggs = normalizePackagePrice(540, 'dozen', 'pcs');
  assert.equal(dozenEggs.isValid, true);
  assert.equal(dozenEggs.pricePerBaseUnit, 45);

  // 10 pcs eggs at Rs. 420 -> Rs. 42/pcs
  const tenPcs = normalizePackagePrice(420, '10 pcs', 'pcs');
  assert.equal(tenPcs.isValid, true);
  assert.equal(tenPcs.pricePerBaseUnit, 42);
});

test('price normalization: rejects invalid prices and incompatible units cleanly', () => {
  const neg = normalizePackagePrice(-50, '1kg', 'kg');
  assert.equal(neg.isValid, false);

  const mismatch = normalizePackagePrice(350, '500ml', 'kg');
  assert.equal(mismatch.isValid, false);
  assert.ok(mismatch.error?.includes('does not match'));

  const parsed = parsePackageSize('250g', 'kg');
  assert.equal(parsed.isValid, true);
  assert.equal(parsed.packageSizeValue, 250);
  assert.equal(parsed.packageSizeUnit, 'g');
  assert.equal(parsed.baseUnitsCount, 0.25);

  const meta = getProvenanceMeta('community_reported');
  assert.equal(meta.label, 'Community-Reported');
});

test('CSV price importer: validates rows, normalizes pack sizes, and reports malformed lines', () => {
  const sampleRes = parseShopPricesCsv(SAMPLE_PRICE_CSV, 'merchant_reported', [
    { id: 'kamals-kade', name: "Kamal's Kade – Dalada Veediya", shortName: "Kamal's Kade" },
    { id: 'cargills-peradeniya', name: 'Cargills Food City – Peradeniya Rd', shortName: 'Cargills Peradeniya' },
  ]);
  assert.equal(sampleRes.validRows.length, 6);
  assert.equal(sampleRes.errors.length, 0);
  assert.equal(sampleRes.validRows[0].pricePerBaseUnit, 224); // 1120 / 5kg

  const badCsv = [
    'shop_name,product_name,price_lkr,package_size,stock_status',
    'Keells KCC,Red Dhal,-100,500g,in_stock',
    'Keells KCC,Unknown Space Fruit,500,1kg,in_stock',
    'Keells KCC,Red Dhal,165,500g,out_of_stock',
  ].join('\n');

  const parsed = parseShopPricesCsv(badCsv, 'community_reported', [
    { id: 'keells-kcc', name: 'Keells – Kandy City Centre', shortName: 'Keells KCC' },
  ]);
  assert.equal(parsed.validRows.length, 1);
  assert.equal(parsed.validRows[0].stockStatus, 'out_of_stock');
  assert.equal(parsed.validRows[0].pricePerBaseUnit, 330);
  assert.equal(parsed.errors.length, 2);
});

test('stock filtering & missing data: out-of-stock items are excluded and never fabricated', () => {
  const basket: GroceryItem[] = [
    { id: 'g1', catalogId: 'cat-red-dhal', name: 'Red Mysoor Dhal', category: 'Pulses', quantity: 1, unit: 'kg', normalizedBaseQty: 1, icon: '🟠' },
    { id: 'g2', catalogId: 'cat-coconut', name: 'Fresh Coconut (Medium)', category: 'Fresh Produce', quantity: 2, unit: 'pcs', normalizedBaseQty: 2, icon: '🥥' },
    { id: 'g3', catalogId: undefined, name: 'Rare Artisan Saffron', category: 'Custom', quantity: 1, unit: 'pack', normalizedBaseQty: 1, icon: '✨' },
  ];

  const oosOverrides: ShopPriceRecord[] = [
    {
      id: 'keells-kcc__cat-red-dhal',
      shopId: 'keells-kcc',
      shopLabel: 'Keells – Kandy City Centre',
      catalogId: 'cat-red-dhal',
      productName: 'Red Mysoor Dhal',
      packagePriceLkr: 340,
      packageSizeValue: 1,
      packageSizeUnit: 'kg',
      pricePerBaseUnit: 340,
      basePriceUnit: 'kg',
      stockStatus: 'out_of_stock',
      source: 'merchant_reported',
      submittedByUid: 'merchant-1',
      userConfirmed: true,
      updatedAtIso: new Date().toISOString(),
      updatedAtLabel: 'Just now',
    },
  ];

  const result = evaluateKandyShoppingPlans({
    groceryList: basket,
    selectedPriorities: ['money'],
    originLocation: 'Kandy City Centre',
    shopPrices: oosOverrides,
  });

  const keellsEval = result.allStoreEvaluations.find((e) => e.primaryStore.id === 'keells-kcc');
  assert.ok(keellsEval);
  const dhalLine = keellsEval.lineItems.find((li) => li.catalogId === 'cat-red-dhal');
  assert.equal(dhalLine?.status, 'out_of_stock');
  assert.equal(dhalLine?.lineTotalLkr, null);
  assert.equal(dhalLine?.provenance, 'merchant_reported');

  // Rare custom item is never given an invented price anywhere
  assert.equal(keellsEval.isCompleteBasket, false);
  assert.ok(keellsEval.missingItems.some((m) => m.name === 'Rare Artisan Saffron'));
  assert.ok(keellsEval.incompletePlanWarning);
});

test('basket optimization: Cheapest requires complete basket and uses 2-shop split when needed', () => {
  const basket: GroceryItem[] = [
    { id: 'i1', catalogId: 'cat-red-dhal', name: 'Red Mysoor Dhal', category: 'Pulses', quantity: 1, unit: 'kg', normalizedBaseQty: 1, icon: '🟠' },
    { id: 'i2', catalogId: 'cat-coconut', name: 'Fresh Coconut (Medium)', category: 'Fresh Produce', quantity: 2, unit: 'pcs', normalizedBaseQty: 2, icon: '🥥' },
  ];

  // Mark coconut out of stock at all single stores except keells-kcc,
  // and mark red-dhal out of stock at keells-kcc -> NO single store has 100% stock,
  // so deterministic 2-shop split MUST produce a complete basket for Cheapest!
  const shopPrices: ShopPriceRecord[] = [
    'cargills-peradeniya',
    'kandy-central-market',
    'arpico-peradeniya',
    'peradeniya-agro',
    'sathosa-kandy',
    'kamals-kade',
  ].map((shopId) => ({
    id: `${shopId}__cat-coconut`,
    shopId,
    shopLabel: shopId,
    catalogId: 'cat-coconut',
    productName: 'Fresh Coconut',
    packagePriceLkr: 100,
    packageSizeValue: 1,
    packageSizeUnit: 'pcs',
    pricePerBaseUnit: 100,
    basePriceUnit: 'pcs',
    stockStatus: 'out_of_stock',
    source: 'merchant_reported',
    submittedByUid: 'm1',
    userConfirmed: true,
    updatedAtIso: new Date().toISOString(),
    updatedAtLabel: 'Just now',
  }));

  shopPrices.push({
    id: 'keells-kcc__cat-red-dhal',
    shopId: 'keells-kcc',
    shopLabel: 'Keells – Kandy City Centre',
    catalogId: 'cat-red-dhal',
    productName: 'Red Mysoor Dhal',
    packagePriceLkr: 350,
    packageSizeValue: 1,
    packageSizeUnit: 'kg',
    pricePerBaseUnit: 350,
    basePriceUnit: 'kg',
    stockStatus: 'out_of_stock',
    source: 'merchant_reported',
    submittedByUid: 'm2',
    userConfirmed: true,
    updatedAtIso: new Date().toISOString(),
    updatedAtLabel: 'Just now',
  });

  const res = evaluateKandyShoppingPlans({
    groceryList: basket,
    selectedPriorities: ['money'],
    originLocation: 'Kandy City Centre',
    shopPrices,
    allowMultiStop: true,
  });

  assert.equal(res.plans.cheapest.isCompleteBasket, true);
  assert.equal(res.plans.cheapest.isMultiStop, true);
  assert.equal(res.plans.cheapest.stopsCount, 2);
  assert.equal(res.plans.cheapest.pricedItemsCount, 2);
  assert.equal(res.plans.cheapest.missingCount, 0);
});

test('route source provenance & deduplication: merges Google Places without fabricating prices', () => {
  const dupPlaces: DiscoveredPlaceShop[] = [
    {
      placeId: 'ChIJ_keells_kcc',
      name: 'Keells Super Kandy City Centre',
      address: 'Dalada Veediya, Kandy',
      location: { lat: 7.2924, lng: 80.6373 },
      businessStatus: 'OPERATIONAL',
      openNow: true,
      weekdayDescriptions: [],
      googleMapsUri: 'https://maps.google.com/?cid=1',
      fetchedAt: new Date().toISOString(),
      primaryType: 'supermarket',
      primaryTypeLabel: 'Supermarket',
      types: ['supermarket'],
      source: 'google_places_live',
    },
    {
      placeId: 'ChIJ_keells_kcc', // duplicate placeId must be removed
      name: 'Keells Super Kandy City Centre Duplicate',
      address: 'Dalada Veediya, Kandy',
      location: { lat: 7.2924, lng: 80.6373 },
      businessStatus: 'OPERATIONAL',
      openNow: true,
      weekdayDescriptions: [],
      googleMapsUri: 'https://maps.google.com/?cid=1',
      fetchedAt: new Date().toISOString(),
      primaryType: 'supermarket',
      primaryTypeLabel: 'Supermarket',
      types: ['supermarket'],
      source: 'google_places_live',
    },
    {
      placeId: 'ChIJ_brand_new_kandy_shop',
      name: 'Peradeniya Organic Mart',
      address: 'Peradeniya Road, Kandy',
      location: { lat: 7.281, lng: 80.622 },
      businessStatus: 'OPERATIONAL',
      openNow: true,
      weekdayDescriptions: [],
      googleMapsUri: 'https://maps.google.com/?cid=2',
      fetchedAt: new Date().toISOString(),
      primaryType: 'grocery_store',
      primaryTypeLabel: 'Grocery Store',
      types: ['grocery_store'],
      source: 'google_places_live',
    },
  ];

  const deduped = deduplicateShopsByPlaceId(dupPlaces);
  assert.equal(deduped.length, 2);

  const merged = buildMergedKandyStores(deduped);
  const newShop = merged.find((s) => s.placeId === 'ChIJ_brand_new_kandy_shop');
  assert.ok(newShop);
  assert.equal(Object.keys(newShop.itemPrices).length, 0); // NEVER fabricates prices for newly discovered shops!

  const routeMatrix: Record<string, RouteMatrixEntryClient> = {
    ChIJ_keells_kcc: {
      destinationId: 'ChIJ_keells_kcc',
      distanceMeters: 1800,
      distanceKm: 1.8,
      durationSeconds: 360,
      durationMinutes: 6,
      condition: 'ROUTE_EXISTS',
      routeSource: 'verified_map_route',
    },
  };

  const rates = getVendorPricesForItem(
    { id: 'c1', catalogId: 'cat-coconut', name: 'Fresh Coconut', category: 'Fresh Produce', quantity: 1, unit: 'pcs', icon: '🥥' },
    'Kandy City Centre',
    [],
    [],
    deduped,
    routeMatrix
  );

  const newShopRate = rates.find((r) => r.placeId === 'ChIJ_brand_new_kandy_shop');
  assert.equal(newShopRate?.dataSource, 'missing');
  assert.equal(newShopRate?.totalPrice, 0);

  const keellsRate = rates.find((r) => r.placeId === 'ChIJ_keells_kcc');
  assert.equal(keellsRate?.routeSource, 'verified_map_route');
  assert.ok(keellsRate?.distance.includes('1.8 km (road)'));
});

test('sustainability & fuel cost math responds to transport mode and configurable assumptions', () => {
  const carImpact = calculateTripSustainability(3.0, 0, 'car', 8.0, DEFAULT_SUSTAINABILITY_ASSUMPTIONS);
  // 6.0 km round trip at 12 km/L = 0.5 L -> Rs. 185 fuel, 1155 g CO2
  assert.equal(carImpact.roundTripDistanceKm, 6);
  assert.equal(carImpact.estimatedFuelLitres, 0.5);
  assert.equal(carImpact.estimatedFuelCostLkr, 185);
  assert.equal(carImpact.estimatedCo2Grams, 1155);
  assert.ok(carImpact.co2SavedGrams > 0);

  const walkImpact = calculateTripSustainability(1.5, 0, 'walk', 5.0, DEFAULT_SUSTAINABILITY_ASSUMPTIONS);
  assert.equal(walkImpact.estimatedFuelLitres, 0);
  assert.equal(walkImpact.estimatedFuelCostLkr, 0);
  assert.equal(walkImpact.estimatedCo2Grams, 0);

  const customPetrol = calculateTripSustainability(6.0, 0, 'car', 12.0, {
    ...DEFAULT_SUSTAINABILITY_ASSUMPTIONS,
    petrolPricePerLitreLkr: 500,
    fuelEconomyKmPerLitre: { ...DEFAULT_SUSTAINABILITY_ASSUMPTIONS.fuelEconomyKmPerLitre, car: 10 },
  });
  // 12 km round trip at 10 km/L = 1.2 L * Rs. 500 = Rs. 600
  assert.equal(customPetrol.estimatedFuelCostLkr, 600);
});

test('registered suppliers (farmers, home gardeners, kades) merge with zero fabricated prices and compete once priced', () => {
  const farmer: SupplierProfile = {
    id: 'sup_hanthana_farmer',
    name: 'Hanthana Direct Vegetable Farm',
    supplierType: 'farmer',
    zone: 'Peradeniya Road',
    collectionAddress: 'Lower Hanthana Road, Kandy',
    collectionNotes: 'Farm gate pickup 6 AM - 12 PM',
    location: { lat: 7.2836, lng: 80.6295 },
    openingHours: '6:00 AM - 12:00 PM',
    acceptsCard: false,
    parkingSpots: 4,
    parkingType: 'open-air',
    verifiedSupplier: false,
    source: 'supplier_registered',
  };

  const merged = buildMergedKandyStores([], [farmer]);
  const added = merged.find((s) => s.id === 'sup_hanthana_farmer');
  assert.ok(added);
  assert.equal(added.supplierType, 'farmer');
  assert.equal(Object.keys(added.itemPrices).length, 0); // NEVER fabricates prices

  const basket: GroceryItem[] = [
    { id: 'c1', catalogId: 'cat-coconut', name: 'Fresh Coconut (Medium)', category: 'Fresh Produce', quantity: 2, unit: 'pcs', normalizedBaseQty: 2, icon: '🥥' },
  ];

  // Once the farmer records a real price, they enter the recommendation comparison fairly
  const farmerPrice: ShopPriceRecord[] = [
    {
      id: 'sup_hanthana_farmer__cat-coconut',
      shopId: 'sup_hanthana_farmer',
      shopLabel: 'Hanthana Direct Vegetable Farm',
      catalogId: 'cat-coconut',
      productName: 'Fresh Coconut (Medium)',
      packagePriceLkr: 90,
      packageSizeValue: 1,
      packageSizeUnit: 'pcs',
      pricePerBaseUnit: 90,
      basePriceUnit: 'pcs',
      stockStatus: 'in_stock',
      source: 'merchant_reported',
      submittedByUid: 'farmer-uid-1',
      userConfirmed: true,
      updatedAtIso: new Date().toISOString(),
      updatedAtLabel: 'Just now',
    },
  ];

  const evalResult = evaluateKandyShoppingPlans({
    groceryList: basket,
    selectedPriorities: ['money'],
    originLocation: 'Kandy City Centre',
    shopPrices: farmerPrice,
    registeredSuppliers: [farmer],
  });

  assert.equal(evalResult.plans.cheapest.primaryStore.id, 'sup_hanthana_farmer');
  assert.equal(evalResult.plans.cheapest.netBasketLkr, 180);
});

test('approximate Haversine routing and SSRF URL protection work reliably', () => {
  const straightKm = calculateHaversineKm(
    { lat: 7.2906, lng: 80.6337 },
    { lat: 7.2698, lng: 80.5969 }
  );
  assert.ok(straightKm > 3 && straightKm < 7);

  const matrix = buildApproximateRouteMatrix({
    origin: { lat: 7.2906, lng: 80.6337 },
    destinations: [{ id: 'farm-1', location: { lat: 7.2698, lng: 80.5969 } }],
    transportMode: 'car',
    fallbackReason: 'OSRM temporarily unavailable',
  });
  assert.equal(matrix.provider, 'approximate_haversine');
  assert.equal(matrix.fallbackUsed, true);
  assert.equal(matrix.entries[0].routeSource, 'approximate_estimate');
  assert.ok(matrix.entries[0].distanceKm > straightKm);

  const route = buildApproximateMultiStopRoute({
    origin: { lat: 7.2906, lng: 80.6337 },
    stops: [{ lat: 7.2698, lng: 80.5969 }],
    transportMode: 'car',
    returnToOrigin: true,
  });
  assert.equal(route.routeSource, 'approximate_estimate');
  assert.equal(route.legs.length, 2);
  assert.ok(route.approximationNote && route.approximationNote.length > 10);

  // SSRF validation (throws on unsafe URLs)
  assert.equal(validateSafePublicBaseUrl('https://router.project-osrm.org', 'OSRM'), 'https://router.project-osrm.org');
  assert.throws(() => validateSafePublicBaseUrl('http://router.project-osrm.org', 'OSRM'));
  assert.throws(() => validateSafePublicBaseUrl('https://localhost:8080', 'OSRM'));
  assert.throws(() => validateSafePublicBaseUrl('https://127.0.0.1/admin', 'OSRM'));
  assert.throws(() => validateSafePublicBaseUrl('https://169.254.169.254/latest/meta-data', 'OSRM'));
  assert.throws(() => validateSafePublicBaseUrl('https://10.0.0.5/internal', 'OSRM'));
});

