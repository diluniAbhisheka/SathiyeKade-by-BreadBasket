import 'dotenv/config';
import express, { type Express, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import {
  computeMultiStopRoute,
  computeRouteMatrixForDestinations,
  discoverKandyShops,
  getGoogleMapsApiKey,
  isGoogleMapsEnabled,
  KANDY_ORIGIN_COORDS,
  type LatLng,
} from './server/googleMapsService.ts';
import {
  buildApproximateMultiStopRoute,
  buildApproximateRouteMatrix,
  computeOsrmMultiStopRoute,
  computeOsrmRouteMatrix,
  discoverOsmKandyShops,
} from './server/osmRoutingService.ts';
import { createRateLimiter, DailyBudgetGuard, TtlCache } from './server/rateLimiter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);
const MAX_IMAGE_BASE64_LENGTH = 11_000_000; // ~8 MB decoded limit
const ALLOWED_UNITS = new Set([
  'kg',
  'g',
  '500g',
  '250g',
  '100g',
  'L',
  'ml',
  'pcs',
  'pack',
  '5kg pack',
  'bottle',
  'bundle',
  'dozen',
  'tin',
]);

export interface RawExtractedItem {
  rawText: string;
  normalizedName: string;
  quantity: number;
  unit: string;
  confidence: 'high' | 'medium' | 'low';
  needsConfirmation: boolean;
  uncertaintyReason?: string;
  detectedLanguage?: string;
  /** Optional printed receipt price fields — NEVER invented; omitted if not visible */
  unitPriceLkr?: number;
  lineTotalLkr?: number;
  packageSizeText?: string;
}

export interface ValidatedExtractionResult {
  isValidGroceryImage: boolean;
  documentType: 'handwritten_list' | 'printed_receipt' | 'text_input' | 'other';
  detectedLanguages: string[];
  warningMessage?: string;
  receiptStoreName?: string;
  receiptDate?: string;
  items: RawExtractedItem[];
  modelUsed: string;
  extractedAt: string;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeUnit(unitRaw: unknown): string {
  if (typeof unitRaw !== 'string') return 'pcs';
  const u = unitRaw.trim().toLowerCase();
  if (!u) return 'pcs';
  if (u === 'kilogram' || u === 'kilograms' || u === 'kilo' || u === 'kilos' || u === 'kg') return 'kg';
  if (u === 'gram' || u === 'grams' || u === 'g' || u === 'gm' || u === 'gms') return 'g';
  if (u === '500g' || u === '500 g' || u === 'half kg') return '500g';
  if (u === '250g' || u === '250 g' || u === 'quarter kg') return '250g';
  if (u === '100g' || u === '100 g') return '100g';
  if (u === 'l' || u === 'litre' || u === 'liter' || u === 'litres' || u === 'liters') return 'L';
  if (u === 'ml' || u === 'millilitre' || u === 'milliliter') return 'ml';
  if (u === 'pack' || u === 'packet' || u === 'pkt' || u === 'bag') return 'pack';
  if (u === '5kg pack' || u === '5 kg pack') return '5kg pack';
  if (u === 'bottle' || u === 'btl') return 'bottle';
  if (u === 'bundle' || u === 'bunch' || u === 'miti') return 'bundle';
  if (u === 'dozen' || u === 'doz') return 'dozen';
  if (u === 'tin' || u === 'can') return 'tin';
  if (u === 'pcs' || u === 'pc' || u === 'piece' || u === 'pieces' || u === 'nos' || u === 'gedi' || u === 'item' || u === 'unit') {
    return 'pcs';
  }
  return ALLOWED_UNITS.has(u) ? u : 'pcs';
}

function sanitizeOptionalPositivePrice(val: unknown): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  if (val <= 0 || val > 500_000) return undefined;
  return Math.round(val * 100) / 100;
}

export function validateExtractionPayload(
  parsed: unknown,
  fallbackDocType: ValidatedExtractionResult['documentType']
): ValidatedExtractionResult {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Model returned an empty or malformed JSON structure.');
  }
  const obj = parsed as Record<string, unknown>;
  const rawIsValid = Boolean(obj.isValidGroceryImage);
  const rawDocType = typeof obj.documentType === 'string' ? obj.documentType : fallbackDocType;
  const documentType: ValidatedExtractionResult['documentType'] =
    rawDocType === 'handwritten_list' ||
    rawDocType === 'printed_receipt' ||
    rawDocType === 'text_input' ||
    rawDocType === 'other'
      ? rawDocType
      : fallbackDocType;

  const detectedLanguages = Array.isArray(obj.detectedLanguages)
    ? obj.detectedLanguages
        .filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
        .slice(0, 6)
    : [];

  let warningMessage =
    typeof obj.warningMessage === 'string' && obj.warningMessage.trim().length > 0
      ? obj.warningMessage.trim().slice(0, 240)
      : undefined;

  const receiptStoreName =
    typeof obj.receiptStoreName === 'string' && obj.receiptStoreName.trim().length > 0
      ? obj.receiptStoreName.trim().slice(0, 120)
      : undefined;

  const receiptDate =
    typeof obj.receiptDate === 'string' && obj.receiptDate.trim().length > 0
      ? obj.receiptDate.trim().slice(0, 40)
      : undefined;

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: RawExtractedItem[] = [];

  for (const entry of rawItems.slice(0, 40)) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const rawText = typeof rec.rawText === 'string' ? rec.rawText.trim().slice(0, 120) : '';
    const normalizedName =
      typeof rec.normalizedName === 'string' ? rec.normalizedName.trim().slice(0, 120) : rawText;

    if (!normalizedName && !rawText) continue;

    let quantity = typeof rec.quantity === 'number' && Number.isFinite(rec.quantity) ? rec.quantity : 1;
    let unit = sanitizeUnit(rec.unit);
    let uncertaintyReason =
      typeof rec.uncertaintyReason === 'string' && rec.uncertaintyReason.trim().length > 0
        ? rec.uncertaintyReason.trim().slice(0, 180)
        : undefined;

    if (quantity <= 0 || quantity > 500) {
      quantity = 1;
      uncertaintyReason = uncertaintyReason || 'Quantity was unclear and defaulted to 1; please verify.';
    }

    // Normalize common gram amounts into canonical Sri Lankan market weights
    if (unit === 'g') {
      if (quantity === 500) {
        quantity = 1;
        unit = '500g';
      } else if (quantity === 250) {
        quantity = 1;
        unit = '250g';
      } else if (quantity === 100) {
        quantity = 1;
        unit = '100g';
      } else if (quantity >= 1000 && quantity % 1000 === 0) {
        quantity = quantity / 1000;
        unit = 'kg';
      }
    }

    const rawConfidence = typeof rec.confidence === 'string' ? rec.confidence.toLowerCase() : 'medium';
    const confidence: 'high' | 'medium' | 'low' =
      rawConfidence === 'high' || rawConfidence === 'medium' || rawConfidence === 'low'
        ? rawConfidence
        : 'medium';

    const unitPriceLkr = sanitizeOptionalPositivePrice(rec.unitPriceLkr);
    const lineTotalLkr = sanitizeOptionalPositivePrice(rec.lineTotalLkr);
    const packageSizeText =
      typeof rec.packageSizeText === 'string' && rec.packageSizeText.trim().length > 0
        ? rec.packageSizeText.trim().slice(0, 40)
        : undefined;

    // Receipt prices always require explicit user confirmation before persisting
    const needsConfirmation =
      Boolean(rec.needsConfirmation) ||
      confidence !== 'high' ||
      Boolean(uncertaintyReason) ||
      documentType === 'printed_receipt' ||
      !rawIsValid;

    items.push({
      rawText: rawText || normalizedName,
      normalizedName: normalizedName || rawText,
      quantity: Math.round(quantity * 100) / 100,
      unit,
      confidence,
      needsConfirmation,
      uncertaintyReason:
        uncertaintyReason ||
        (!rawIsValid
          ? 'Handwriting or image quality was partially uncertain; please verify before adding.'
          : undefined),
      detectedLanguage:
        typeof rec.detectedLanguage === 'string' ? rec.detectedLanguage.trim().slice(0, 40) : undefined,
      unitPriceLkr,
      lineTotalLkr,
      packageSizeText,
    });
  }

  // Reconcile contradictory model output: if items were actually extracted, do not discard them;
  // surface them with mandatory user confirmation while keeping empty non-grocery rejections intact.
  const isValidGroceryImage = rawIsValid || items.length > 0;
  if (!rawIsValid && items.length > 0 && !warningMessage) {
    warningMessage =
      'Some handwriting or image details were uncertain. Please review and confirm each extracted item before adding.';
  }

  return {
    isValidGroceryImage,
    documentType,
    detectedLanguages,
    warningMessage,
    receiptStoreName,
    receiptDate,
    items,
    modelUsed: 'gemini-4-hydrogen',
    extractedAt: new Date().toISOString(),
  };
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.toLowerCase().includes('high demand') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      const backoffMs = attempt === 1 ? 1000 : 2500;
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }
  throw lastError;
}

const EXTRACTION_SYSTEM_INSTRUCTION = `You are a careful, responsible Sri Lankan grocery list and receipt extraction assistant for Sathiye Kade (Kandy, Sri Lanka).
Your job is ONLY to extract grocery items, quantities, units, and (ONLY if clearly printed on a receipt) the printed store name, date, package size, and LKR prices from handwritten shopping lists, printed supermarket/kade receipts, or multilingual shopper notes.

CRITICAL RESPONSIBLE AI RULES:
1. Support Sinhala (සිංහල), Tamil (தமிழ்), English, and transliterated Sri Lankan grocery terms (e.g., pol / පොල් / தேங்காய் = Fresh Coconut, parippu / පරිප්පු / பருப்பு = Red Mysoor Dhal, rathu lunu / රතු ලූනු / சின்ன வெங்காயம் = Local Red Onions, loku lunu / බී ලූනු / பெரிய வெங்காயம் = Big Onions, amu miris / අමු මිරිස් / பச்சை மிளகாய் = Green Chillies, keeri samba / කීරි සම්බා = Keeri Samba Rice, biththara / බිත්තර / முட்டை = Eggs, thakkali / තක්කාලි / தக்காளி = Tomatoes, kiri / කිරි / பால் = Fresh Milk, karapincha / කරපිංචා / கறிவேப்பிலை = Curry Leaves, gotukola / ගොටුකොළ = Gotukola, ala / අල / உருளைக்கிழங்கு = Potatoes, sudu lunu / සුදු ලූනු / பூண்டு = Garlic, seeni / සීනි / சீனி = Sugar).
2. NEVER invent prices, store names, stock availability, or grocery items that are not actually visible in the image or text. If no price is shown, omit unitPriceLkr and lineTotalLkr completely.
3. If the uploaded image is NOT a shopping list, grocery note, or grocery receipt (for example, a random photo, blank/unreadable image, or non-grocery object), set isValidGroceryImage to false, return an empty items array, and explain politely in warningMessage.
4. If handwriting or receipt ink is smudged, partial, ambiguous, or missing a quantity/unit, set confidence to "low" or "medium", set needsConfirmation to true, and explain why in uncertaintyReason.
5. Ignore receipt subtotals, grand totals, tax/VAT lines, cashier IDs, loyalty points, and footer lines on printed receipts. Extract only actual grocery items.
6. Normalize item names into clean English Sri Lankan grocery names while preserving the exact original phrase in rawText.`;

const EXTRACTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    isValidGroceryImage: {
      type: Type.BOOLEAN,
      description: 'True if the image or text contains a grocery shopping list or grocery receipt.',
    },
    documentType: {
      type: Type.STRING,
      description: 'One of: handwritten_list, printed_receipt, text_input, other.',
    },
    detectedLanguages: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Languages or scripts detected, e.g., English, Sinhala, Tamil, Singlish.',
    },
    warningMessage: {
      type: Type.STRING,
      description: 'Optional warning if image is blurry, invalid, partially unreadable, or ambiguous.',
    },
    receiptStoreName: {
      type: Type.STRING,
      description: 'ONLY if visibly printed on a grocery receipt header, the store name. Omit otherwise.',
    },
    receiptDate: {
      type: Type.STRING,
      description: 'ONLY if visibly printed on a grocery receipt, the receipt date string. Omit otherwise.',
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          rawText: {
            type: Type.STRING,
            description: 'Exact phrase read from the image or note.',
          },
          normalizedName: {
            type: Type.STRING,
            description: 'Clean standardized English Sri Lankan grocery product name.',
          },
          quantity: {
            type: Type.NUMBER,
            description: 'Numeric quantity (default 1 if missing, and flag needsConfirmation).',
          },
          unit: {
            type: Type.STRING,
            description: 'Normalized unit such as kg, g, 500g, 250g, 100g, L, ml, pcs, pack, bottle, bundle, dozen.',
          },
          confidence: {
            type: Type.STRING,
            description: 'Extraction certainty: high, medium, or low.',
          },
          needsConfirmation: {
            type: Type.BOOLEAN,
            description: 'True if the user should double-check the name, quantity, unit, or price.',
          },
          uncertaintyReason: {
            type: Type.STRING,
            description: 'Short explanation if needsConfirmation is true.',
          },
          detectedLanguage: {
            type: Type.STRING,
            description: 'Language of this line item (English, Sinhala, Tamil, Singlish, Tanglish).',
          },
          unitPriceLkr: {
            type: Type.NUMBER,
            description: 'ONLY if visibly printed on a receipt, the per-unit LKR price. Never guess or invent.',
          },
          lineTotalLkr: {
            type: Type.NUMBER,
            description: 'ONLY if visibly printed on a receipt, the total LKR price for this line. Never guess or invent.',
          },
          packageSizeText: {
            type: Type.STRING,
            description: 'ONLY if printed on receipt/list, package size text like 500g, 5kg, 1L.',
          },
        },
        required: ['rawText', 'normalizedName', 'quantity', 'unit', 'confidence', 'needsConfirmation'],
      },
    },
  },
  required: ['isValidGroceryImage', 'documentType', 'detectedLanguages', 'items'],
};

function isValidCoordinate(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function resolveOriginCoords(originLocation?: string, lat?: unknown, lng?: unknown): LatLng {
  if (isValidCoordinate(lat, lng)) {
    return { lat: lat as number, lng: lng as number };
  }
  if (originLocation && KANDY_ORIGIN_COORDS[originLocation]) {
    return KANDY_ORIGIN_COORDS[originLocation];
  }
  return KANDY_ORIGIN_COORDS['Kandy City Centre'];
}

export interface CreateAppOptions {
  fetchImpl?: typeof fetch;
  zeroCostDemoMode?: boolean;
  enableGoogleMaps?: boolean;
  enableOsmDiscovery?: boolean;
  enableOsrmRouting?: boolean;
  rateLimits?: {
    extractMaxPerMin?: number;
    placesMaxPerMin?: number;
    routesMaxPerMin?: number;
  };
  dailyBudgets?: {
    gemini?: number;
    places?: number;
    routes?: number;
    osmDiscovery?: number;
    osrmRoutes?: number;
  };
}

function readPositiveEnvInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  const isZeroCostDemoMode = () =>
    options.zeroCostDemoMode ?? process.env.ZERO_COST_DEMO_MODE === 'true';

  const isOptionalGoogleEnabled = () => {
    if (isZeroCostDemoMode()) return false;
    if (typeof options.enableGoogleMaps === 'boolean') {
      return options.enableGoogleMaps && Boolean(getGoogleMapsApiKey());
    }
    return isGoogleMapsEnabled();
  };

  const isOsmDiscoveryEnabled = () => {
    if (isZeroCostDemoMode()) return false;
    if (typeof options.enableOsmDiscovery === 'boolean') return options.enableOsmDiscovery;
    return process.env.ENABLE_OSM_DISCOVERY !== 'false';
  };

  const isOsrmRoutingEnabled = () => {
    if (isZeroCostDemoMode()) return false;
    if (typeof options.enableOsrmRouting === 'boolean') return options.enableOsrmRouting;
    return process.env.ENABLE_OSRM_ROUTING !== 'false';
  };

  const dailyBudget = new DailyBudgetGuard({
    gemini: options.dailyBudgets?.gemini ?? readPositiveEnvInt('MAX_DAILY_GEMINI_REQUESTS', 200),
    places: options.dailyBudgets?.places ?? readPositiveEnvInt('MAX_DAILY_PLACES_REQUESTS', 50),
    routes: options.dailyBudgets?.routes ?? readPositiveEnvInt('MAX_DAILY_ROUTES_REQUESTS', 80),
    osmDiscovery:
      options.dailyBudgets?.osmDiscovery ?? readPositiveEnvInt('MAX_DAILY_OSM_DISCOVERY_REQUESTS', 120),
    osrmRoutes:
      options.dailyBudgets?.osrmRoutes ?? readPositiveEnvInt('MAX_DAILY_OSRM_REQUESTS', 240),
  });

  // Short-lived in-memory caches (15-20 min TTL) to respect free-tier OSM/OSRM limits and avoid duplicate calls
  const placesCache = new TtlCache<unknown>(50);
  const routesCache = new TtlCache<unknown>(100);

  const extractLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests:
      options.rateLimits?.extractMaxPerMin ?? readPositiveEnvInt('RATE_LIMIT_EXTRACT_PER_MIN', 15),
    keyPrefix: 'extract',
  });
  const placesLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests:
      options.rateLimits?.placesMaxPerMin ?? readPositiveEnvInt('RATE_LIMIT_DISCOVER_PER_MIN', 15),
    keyPrefix: 'places',
  });
  const routesLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests:
      options.rateLimits?.routesMaxPerMin ?? readPositiveEnvInt('RATE_LIMIT_ROUTES_PER_MIN', 25),
    keyPrefix: 'routes',
  });

  // Health & integration availability check (never reveals any API keys)
  app.get('/api/health', (_req: Request, res: Response) => {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const googleEnabled = isOptionalGoogleEnabled();
    const zeroCostDemo = isZeroCostDemoMode();
    res.json({
      ok: true,
      zeroCostMode: !googleEnabled,
      zeroCostDemoMode: zeroCostDemo,
      geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
      googleMapsEnabled: googleEnabled,
      mapsConfigured: googleEnabled,
      discoveryProvider: googleEnabled
        ? 'google_places_optional'
        : isOsmDiscoveryEnabled()
        ? 'osm_overpass'
        : 'local_registry',
      routingProvider: googleEnabled
        ? 'google_routes_optional'
        : isOsrmRoutingEnabled()
        ? 'osrm_public'
        : 'approximate_haversine',
      model: 'gemini-4-hydrogen',
      budgets: dailyBudget.getSnapshot(),
    });
  });

  // =========================================================================
  // Phase 1: Shop Discovery (Free OpenStreetMap Overpass default; Google Places strictly opt-in)
  // =========================================================================
  app.get('/api/shops/discover', placesLimiter, async (req: Request, res: Response) => {
    try {
      const originLocation =
        typeof req.query.originLocation === 'string' ? req.query.originLocation.trim() : undefined;
      const latParam = req.query.lat !== undefined ? Number(req.query.lat) : undefined;
      const lngParam = req.query.lng !== undefined ? Number(req.query.lng) : undefined;
      const radiusMeters = req.query.radiusMeters !== undefined ? Number(req.query.radiusMeters) : 4500;
      const queryStr = typeof req.query.query === 'string' ? req.query.query.trim().slice(0, 80) : '';
      const forceRefresh = req.query.refresh === 'true';

      if (
        (req.query.lat !== undefined || req.query.lng !== undefined) &&
        !isValidCoordinate(latParam, lngParam)
      ) {
        return res.status(400).json({
          error: 'Invalid latitude or longitude coordinates.',
          code: 'INVALID_COORDINATES',
        });
      }

      const center = resolveOriginCoords(originLocation, latParam, lngParam);
      const safeRadius = Number.isFinite(radiusMeters) ? radiusMeters : 4500;
      const providerKey = isOptionalGoogleEnabled()
        ? 'google'
        : isOsmDiscoveryEnabled()
        ? 'osm'
        : 'local';
      const cacheKey = `discover:${providerKey}:${center.lat.toFixed(3)}:${center.lng.toFixed(3)}:${Math.round(
        safeRadius
      )}:${queryStr.toLowerCase()}`;

      if (!forceRefresh) {
        const cached = placesCache.get(cacheKey);
        if (cached) {
          return res.json({ ...(cached as Record<string, unknown>), cached: true });
        }
      }

      let fallbackReason: string | undefined;

      // 1. Strictly optional paid Google Places path (only when ENABLE_GOOGLE_MAPS=true + key set)
      if (isOptionalGoogleEnabled()) {
        const gBudget = dailyBudget.consume('places', 1);
        if (gBudget.allowed) {
          try {
            const result = await discoverKandyShops({
              center,
              radiusMeters: safeRadius,
              query: queryStr || undefined,
              fetchImpl: options.fetchImpl,
            });
            const payload = {
              ...result,
              provider: 'google_places_optional',
              originCenter: center,
              fallbackUsed: false,
              cached: false,
            };
            placesCache.set(cacheKey, payload, 15 * 60 * 1000);
            return res.json(payload);
          } catch (err: unknown) {
            fallbackReason =
              err instanceof Error ? err.message : 'Optional Google Places failed; falling back to free OSM.';
          }
        } else {
          fallbackReason = 'Optional Google Places daily cap reached; falling back to free OSM.';
        }
      }

      // 2. Default zero-cost OpenStreetMap Overpass discovery
      if (isOsmDiscoveryEnabled()) {
        const osmBudget = dailyBudget.consume('osmDiscovery', 1);
        if (osmBudget.allowed) {
          try {
            const osmResult = await discoverOsmKandyShops({
              center,
              radiusMeters: safeRadius,
              query: queryStr || undefined,
              fetchImpl: options.fetchImpl,
            });
            const payload = {
              ...osmResult,
              originCenter: center,
              fallbackUsed: Boolean(fallbackReason),
              fallbackReason,
              cached: false,
            };
            placesCache.set(cacheKey, payload, 20 * 60 * 1000);
            return res.json(payload);
          } catch (err: unknown) {
            fallbackReason =
              err instanceof Error
                ? `OpenStreetMap discovery temporarily unavailable (${err.message}). Showing registered suppliers and demo baseline.`
                : 'OpenStreetMap discovery temporarily unavailable. Showing registered suppliers and demo baseline.';
          }
        } else {
          fallbackReason =
            'Daily free OpenStreetMap discovery limit reached on this server. Showing registered suppliers and demo baseline.';
        }
      } else {
        fallbackReason = isZeroCostDemoMode()
          ? 'Zero-cost offline demonstration mode active. Showing registered suppliers and Kandy demo baseline.'
          : 'External shop discovery disabled. Showing registered suppliers and Kandy demo baseline.';
      }

      // 3. Graceful zero-cost fallback (HTTP 200 — app remains fully functional with registered suppliers + baseline)
      return res.json({
        shops: [],
        provider: 'local_registry',
        attribution: 'Registered Suppliers & Kandy Demo Baseline · Map © OpenStreetMap contributors',
        originCenter: center,
        fallbackUsed: true,
        fallbackReason,
        fetchedAt: new Date().toISOString(),
        cached: false,
      });
    } catch (err: unknown) {
      console.error('[/api/shops/discover] Unexpected error:', err);
      return res.json({
        shops: [],
        provider: 'local_registry',
        attribution: 'Registered Suppliers & Kandy Demo Baseline',
        originCenter: KANDY_ORIGIN_COORDS['Kandy City Centre'],
        fallbackUsed: true,
        fallbackReason: 'Shop discovery temporarily unavailable. Showing registered suppliers and demo stores.',
        fetchedAt: new Date().toISOString(),
        cached: false,
      });
    }
  });

  // =========================================================================
  // Phase 2A: Road Distance & Duration Matrix (Free OSRM default -> Approximate Fallback; Google Routes opt-in)
  // =========================================================================
  app.post('/api/routes/matrix', routesLimiter, async (req: Request, res: Response) => {
    try {
      const { origin, originLocation, destinations, transportMode } = req.body ?? {};

      const resolvedOrigin = resolveOriginCoords(
        typeof originLocation === 'string' ? originLocation : undefined,
        origin?.lat,
        origin?.lng
      );

      if (!Array.isArray(destinations) || destinations.length === 0) {
        return res.status(400).json({
          error: 'At least one destination with valid coordinates is required.',
          code: 'INVALID_DESTINATIONS',
        });
      }

      const validDestinations: Array<{ id: string; location: LatLng }> = [];
      for (const d of destinations.slice(0, 20)) {
        if (d && typeof d.id === 'string' && isValidCoordinate(d.lat, d.lng)) {
          validDestinations.push({
            id: d.id.slice(0, 128),
            location: { lat: d.lat, lng: d.lng },
          });
        }
      }

      if (validDestinations.length === 0) {
        return res.status(400).json({
          error: 'No destinations had valid latitude/longitude coordinates.',
          code: 'INVALID_DESTINATIONS',
        });
      }

      const mode: 'car' | 'tuktuk' | 'walk' =
        transportMode === 'walk' || transportMode === 'tuktuk' ? transportMode : 'car';

      const providerKey = isOptionalGoogleEnabled()
        ? 'google'
        : isOsrmRoutingEnabled()
        ? 'osrm'
        : 'approx';

      const cacheKey = `matrix:${providerKey}:${mode}:${resolvedOrigin.lat.toFixed(4)},${resolvedOrigin.lng.toFixed(
        4
      )}:${validDestinations.map((d) => `${d.id}@${d.location.lat.toFixed(4)},${d.location.lng.toFixed(4)}`).join('|')}`;

      const cached = routesCache.get(cacheKey);
      if (cached) {
        return res.json({ ...(cached as Record<string, unknown>), cached: true });
      }

      let fallbackReason: string | undefined;

      // 1. Strictly optional paid Google Routes API v2
      if (isOptionalGoogleEnabled()) {
        const gBudget = dailyBudget.consume('routes', 1);
        if (gBudget.allowed) {
          try {
            const result = await computeRouteMatrixForDestinations({
              origin: resolvedOrigin,
              destinations: validDestinations.slice(0, 15),
              transportMode: mode,
              fetchImpl: options.fetchImpl,
            });
            const payload = {
              ...result,
              routeSource: 'verified_map_route',
              provider: 'google_routes',
              attribution: 'Powered by Google Maps',
              origin: resolvedOrigin,
              fallbackUsed: false,
              cached: false,
            };
            routesCache.set(cacheKey, payload, 15 * 60 * 1000);
            return res.json(payload);
          } catch (err: unknown) {
            fallbackReason =
              err instanceof Error ? err.message : 'Optional Google Routes unavailable; trying free OSRM routing.';
          }
        } else {
          fallbackReason = 'Optional Google Routes daily budget reached; trying free OSRM routing.';
        }
      }

      // 2. Default zero-cost OSRM public routing service (respecting daily limit + timeout)
      if (isOsrmRoutingEnabled()) {
        const osrmBudget = dailyBudget.consume('osrmRoutes', 1);
        if (osrmBudget.allowed) {
          try {
            const osrmResult = await computeOsrmRouteMatrix({
              origin: resolvedOrigin,
              destinations: validDestinations,
              transportMode: mode,
              fetchImpl: options.fetchImpl,
            });
            const payload = {
              ...osrmResult,
              origin: resolvedOrigin,
              fallbackUsed: Boolean(fallbackReason),
              fallbackReason,
              cached: false,
            };
            routesCache.set(cacheKey, payload, 15 * 60 * 1000);
            return res.json(payload);
          } catch (err: unknown) {
            fallbackReason =
              err instanceof Error
                ? `Free OSRM routing unavailable (${err.message}). Using clearly labelled approximate distances.`
                : 'Free OSRM routing unavailable. Using clearly labelled approximate distances.';
          }
        } else {
          fallbackReason =
            'Daily free OSRM routing limit reached on this server. Using clearly labelled approximate distances.';
        }
      } else {
        fallbackReason = isZeroCostDemoMode()
          ? 'Zero-cost offline demonstration mode active. Using clearly labelled approximate distances.'
          : 'External routing disabled. Using clearly labelled approximate distances.';
      }

      // 3. Always-available clearly labelled approximate calculation (HTTP 200)
      const approx = buildApproximateRouteMatrix({
        origin: resolvedOrigin,
        destinations: validDestinations,
        transportMode: mode,
        fallbackReason,
      });
      const payload = { ...approx, origin: resolvedOrigin, cached: false };
      routesCache.set(cacheKey, payload, 5 * 60 * 1000);
      return res.json(payload);
    } catch (err: unknown) {
      console.error('[/api/routes/matrix] Unexpected error:', err);
      const resolvedOrigin = KANDY_ORIGIN_COORDS['Kandy City Centre'];
      const approx = buildApproximateRouteMatrix({
        origin: resolvedOrigin,
        destinations: [],
        transportMode: 'car',
        fallbackReason: 'Routing error; falling back to approximate distances.',
      });
      return res.json({ ...approx, origin: resolvedOrigin, cached: false });
    }
  });

  // =========================================================================
  // Phase 2B: Single-Shop & Multi-Shop Route Computation (Free OSRM default -> Approximate Fallback)
  // =========================================================================
  app.post('/api/routes/compute', routesLimiter, async (req: Request, res: Response) => {
    try {
      const { origin, originLocation, stops, returnToOrigin, transportMode, optimizeWaypointOrder } =
        req.body ?? {};

      const resolvedOrigin = resolveOriginCoords(
        typeof originLocation === 'string' ? originLocation : undefined,
        origin?.lat,
        origin?.lng
      );

      if (!Array.isArray(stops) || stops.length === 0 || stops.length > 5) {
        return res.status(400).json({
          error: 'Provide between 1 and 5 valid shop stops.',
          code: 'INVALID_STOPS',
        });
      }

      const validStops: LatLng[] = [];
      for (const s of stops) {
        if (!s || !isValidCoordinate(s.lat, s.lng)) {
          return res.status(400).json({
            error: 'Each route stop must include valid numeric lat and lng coordinates.',
            code: 'INVALID_STOPS',
          });
        }
        validStops.push({ lat: s.lat, lng: s.lng });
      }

      const mode: 'car' | 'tuktuk' | 'walk' =
        transportMode === 'walk' || transportMode === 'tuktuk' ? transportMode : 'car';
      const roundTrip = returnToOrigin !== false;

      const providerKey = isOptionalGoogleEnabled()
        ? 'google'
        : isOsrmRoutingEnabled()
        ? 'osrm'
        : 'approx';

      const cacheKey = `compute:${providerKey}:${mode}:${roundTrip}:${Boolean(
        optimizeWaypointOrder
      )}:${resolvedOrigin.lat.toFixed(4)},${resolvedOrigin.lng.toFixed(4)}:${validStops
        .map((s) => `${s.lat.toFixed(4)},${s.lng.toFixed(4)}`)
        .join('->')}`;

      const cached = routesCache.get(cacheKey);
      if (cached) {
        return res.json({ ...(cached as Record<string, unknown>), cached: true });
      }

      let fallbackReason: string | undefined;

      // 1. Strictly optional paid Google Routes API v2
      if (isOptionalGoogleEnabled()) {
        const gBudget = dailyBudget.consume('routes', 1);
        if (gBudget.allowed) {
          try {
            const result = await computeMultiStopRoute({
              origin: resolvedOrigin,
              stops: validStops,
              returnToOrigin: roundTrip,
              transportMode: mode,
              optimizeWaypointOrder: Boolean(optimizeWaypointOrder),
              fetchImpl: options.fetchImpl,
            });
            const payload = {
              ...result,
              provider: 'google_routes',
              attribution: 'Powered by Google Maps',
              fallbackUsed: false,
              cached: false,
            };
            routesCache.set(cacheKey, payload, 15 * 60 * 1000);
            return res.json(payload);
          } catch (err: unknown) {
            fallbackReason =
              err instanceof Error ? err.message : 'Optional Google Routes failed; trying free OSRM routing.';
          }
        } else {
          fallbackReason = 'Optional Google Routes daily cap reached; trying free OSRM routing.';
        }
      }

      // 2. Default zero-cost OSRM road directions with GeoJSON road geometry
      if (isOsrmRoutingEnabled()) {
        const osrmBudget = dailyBudget.consume('osrmRoutes', 1);
        if (osrmBudget.allowed) {
          try {
            const osrmRoute = await computeOsrmMultiStopRoute({
              origin: resolvedOrigin,
              stops: validStops,
              returnToOrigin: roundTrip,
              transportMode: mode,
              fetchImpl: options.fetchImpl,
            });
            const payload = {
              ...osrmRoute,
              fallbackUsed: Boolean(fallbackReason),
              fallbackReason,
              cached: false,
            };
            routesCache.set(cacheKey, payload, 15 * 60 * 1000);
            return res.json(payload);
          } catch (err: unknown) {
            fallbackReason =
              err instanceof Error
                ? `Free OSRM directions unavailable (${err.message}). Showing clearly labelled approximate route.`
                : 'Free OSRM directions unavailable. Showing clearly labelled approximate route.';
          }
        } else {
          fallbackReason =
            'Daily free OSRM routing limit reached on this server. Showing clearly labelled approximate route.';
        }
      } else {
        fallbackReason = isZeroCostDemoMode()
          ? 'Zero-cost offline demonstration mode active. Showing clearly labelled approximate route.'
          : 'External routing disabled. Showing clearly labelled approximate route.';
      }

      // 3. Always-available clearly labelled approximate route (HTTP 200)
      const approxRoute = buildApproximateMultiStopRoute({
        origin: resolvedOrigin,
        stops: validStops,
        returnToOrigin: roundTrip,
        transportMode: mode,
        fallbackReason,
      });
      routesCache.set(cacheKey, approxRoute, 5 * 60 * 1000);
      return res.json({ ...approxRoute, cached: false });
    } catch (err: unknown) {
      console.error('[/api/routes/compute] Unexpected error:', err);
      return res.status(500).json({
        error: 'Unable to calculate route right now.',
        code: 'ROUTE_COMPUTE_ERROR',
      });
    }
  });

  // =========================================================================
  // Gemini AI Extraction for Handwritten Lists, Printed Receipts & Voice/Text Notes
  // =========================================================================
  app.post('/api/extract-list', extractLimiter, async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, sourceHint, textInput } = req.body ?? {};

      const hasImage = typeof imageBase64 === 'string' && imageBase64.trim().length > 0;
      const hasText = typeof textInput === 'string' && textInput.trim().length > 0;

      if (!hasImage && !hasText) {
        return res.status(400).json({
          error: 'Please upload a photo of a grocery list/receipt or enter a spoken/typed grocery note.',
          code: 'INVALID_INPUT',
        });
      }

      if (hasImage) {
        if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
          return res.status(400).json({
            error: 'Unsupported image format. Please use JPG, PNG, or WEBP.',
            code: 'UNSUPPORTED_MIME_TYPE',
          });
        }
        if (imageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
          return res.status(413).json({
            error: 'Image is too large. Please upload an image smaller than 8 MB.',
            code: 'IMAGE_TOO_LARGE',
          });
        }
      }

      if (hasText && textInput.trim().length > 1500) {
        return res.status(400).json({
          error: 'Text note is too long (maximum 1,500 characters).',
          code: 'TEXT_TOO_LONG',
        });
      }

      const budget = dailyBudget.consume('gemini', 1);
      if (!budget.allowed) {
        return res.status(429).json({
          error: 'Daily AI scan budget reached on this server. Please enter items manually.',
          code: 'DAILY_BUDGET_EXCEEDED',
        });
      }

      const ai = createGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Gemini AI extraction is unavailable because GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets or enter your items manually.',
          code: 'GEMINI_NOT_CONFIGURED',
        });
      }

      const hintLabel =
        sourceHint === 'receipt'
          ? 'printed grocery receipt'
          : sourceHint === 'handwritten_list'
          ? 'handwritten shopping list'
          : 'grocery list or receipt';

      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];

      if (hasImage) {
        const cleanBase64 = imageBase64.includes(',')
          ? imageBase64.slice(imageBase64.indexOf(',') + 1).trim()
          : imageBase64.trim();

        if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
          return res.status(400).json({
            error: 'The uploaded image data appears corrupted. Please retake or re-select the image.',
            code: 'INVALID_BASE64',
          });
        }

        parts.push({
          inlineData: {
            mimeType: mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeType.toLowerCase(),
            data: cleanBase64,
          },
        });
        parts.push({
          text:
            sourceHint === 'receipt'
              ? 'Inspect this printed Sri Lankan grocery receipt. Extract the printed store name (if visible), receipt date (if visible), and each grocery line item with quantity, unit, packageSizeText (if printed), unitPriceLkr (ONLY if printed), and lineTotalLkr (ONLY if printed). Support Sinhala, Tamil, English, and transliterated names. Never invent prices or items.'
              : `Inspect this ${hintLabel}. Extract all grocery items, quantities, and units in structured JSON. Support Sinhala, Tamil, English, and transliterated Sri Lankan grocery terms. Never invent prices or items that are not shown.`,
        });
      } else {
        parts.push({
          text: `Parse this multilingual Sri Lankan grocery note (may contain English, Sinhala, Tamil, or Singlish/Tanglish transliterations) into structured JSON items with quantities and units. Never invent prices or items not mentioned.\n\nNote:\n${textInput.trim()}`,
        });
      }

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: EXTRACTION_RESPONSE_SCHEMA,
            thinkingConfig: {
              thinkingLevel: hasImage ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
            },
            seed: 42,
          },
        })
      );

      const finishReason = response.candidates?.[0]?.finishReason;
      const rawJsonText = (response.text ?? '').trim();
      if (!rawJsonText) {
        console.warn('[/api/extract-list] Empty model response', {
          finishReason,
          hasImage,
          sourceHint,
          mimeType: hasImage ? mimeType : undefined,
        });
        return res.status(502).json({
          error: 'Gemini returned an empty response. Please try again with a clearer photo.',
          code: 'EMPTY_MODEL_RESPONSE',
        });
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJsonText);
      } catch {
        console.warn('[/api/extract-list] Malformed JSON response', {
          finishReason,
          hasImage,
          sourceHint,
          rawLength: rawJsonText.length,
        });
        return res.status(502).json({
          error: 'Could not validate the AI response format. Please retry or add items manually.',
          code: 'INVALID_MODEL_JSON',
        });
      }

      const validated = validateExtractionPayload(
        parsed,
        hasImage ? (sourceHint === 'receipt' ? 'printed_receipt' : 'handwritten_list') : 'text_input'
      );

      if (!validated.isValidGroceryImage || validated.items.length === 0) {
        console.warn('[/api/extract-list] Extraction returned no valid items', {
          finishReason,
          isValidGroceryImage: validated.isValidGroceryImage,
          documentType: validated.documentType,
          itemsCount: validated.items.length,
          warningMessage: validated.warningMessage,
          sourceHint,
          hasImage,
          mimeType: hasImage ? mimeType : undefined,
          base64Bytes: hasImage ? imageBase64.length : undefined,
        });
      }

      return res.json(validated);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[/api/extract-list] Gemini error:', msg);

      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        return res.status(403).json({
          error: 'Gemini API authentication failed. Please check GEMINI_API_KEY in Settings > Secrets.',
          code: 'GEMINI_AUTH_ERROR',
        });
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        return res.status(429).json({
          error: 'Gemini API rate limit reached right now. Please wait a moment and try again, or add items manually.',
          code: 'GEMINI_RATE_LIMITED',
        });
      }
      if (
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.toLowerCase().includes('high demand')
      ) {
        return res.status(503).json({
          error:
            'Gemini is temporarily experiencing high demand. Please tap Retry in a few seconds or enter items manually.',
          code: 'GEMINI_HIGH_DEMAND',
        });
      }

      return res.status(502).json({
        error: 'Unable to process this image with Gemini right now. Please retry or type items manually.',
        code: 'GEMINI_UPSTREAM_ERROR',
      });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Sathiye Kade] Server listening on http://0.0.0.0:${PORT}`);
  });
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
