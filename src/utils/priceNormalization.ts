import { DataProvenance } from '../types';

export type BasePriceUnit = 'kg' | 'pcs' | 'L' | 'pack' | 'bundle' | 'bottle';

export interface ParsedPackageSize {
  packageSizeValue: number;
  packageSizeUnit: string;
  baseUnitsCount: number;
  basePriceUnit: BasePriceUnit;
  isValid: boolean;
  error?: string;
}

export interface NormalizedPriceResult {
  packagePriceLkr: number;
  packageSizeValue: number;
  packageSizeUnit: string;
  pricePerBaseUnit: number;
  basePriceUnit: BasePriceUnit;
  isValid: boolean;
  error?: string;
}

/**
 * Parses a package size string (e.g. "5kg", "500g", "250 g", "1L", "750ml", "12 pcs", "dozen", "bundle")
 * into canonical base units for fair cross-store price comparison.
 */
export function parsePackageSize(
  rawSizeText: string,
  targetBaseUnit: BasePriceUnit
): ParsedPackageSize {
  const cleaned = (rawSizeText || '').trim().toLowerCase().replace(/^per\s+/i, '');

  if (!cleaned) {
    return {
      packageSizeValue: 1,
      packageSizeUnit: targetBaseUnit,
      baseUnitsCount: 1,
      basePriceUnit: targetBaseUnit,
      isValid: true,
    };
  }

  // Handle word-only units like "kg", "dozen", "bundle", "bottle", "pcs", "pack", "L"
  if (cleaned === 'kg' || cleaned === 'kilogram' || cleaned === 'kilo') {
    return {
      packageSizeValue: 1,
      packageSizeUnit: 'kg',
      baseUnitsCount: 1,
      basePriceUnit: 'kg',
      isValid: targetBaseUnit === 'kg',
      error: targetBaseUnit === 'kg' ? undefined : `Cannot normalize weight "kg" to "${targetBaseUnit}".`,
    };
  }

  if (cleaned === 'dozen' || cleaned === 'doz' || cleaned === '1 dozen') {
    return {
      packageSizeValue: 1,
      packageSizeUnit: 'dozen',
      baseUnitsCount: 12,
      basePriceUnit: 'pcs',
      isValid: targetBaseUnit === 'pcs',
      error: targetBaseUnit === 'pcs' ? undefined : `Cannot normalize "dozen" to "${targetBaseUnit}".`,
    };
  }

  if (cleaned === 'bundle' || cleaned === 'bunch' || cleaned === 'miti') {
    return {
      packageSizeValue: 1,
      packageSizeUnit: 'bundle',
      baseUnitsCount: 1,
      basePriceUnit: 'bundle',
      isValid: targetBaseUnit === 'bundle' || targetBaseUnit === 'pcs',
    };
  }

  if (cleaned === 'l' || cleaned === 'liter' || cleaned === 'litre' || cleaned === 'bottle') {
    return {
      packageSizeValue: 1,
      packageSizeUnit: cleaned === 'bottle' ? 'bottle' : 'L',
      baseUnitsCount: 1,
      basePriceUnit: 'L',
      isValid: targetBaseUnit === 'L' || targetBaseUnit === 'bottle',
    };
  }

  if (cleaned === 'pcs' || cleaned === 'pc' || cleaned === 'piece' || cleaned === 'each' || cleaned === 'unit') {
    return {
      packageSizeValue: 1,
      packageSizeUnit: 'pcs',
      baseUnitsCount: 1,
      basePriceUnit: 'pcs',
      isValid: targetBaseUnit === 'pcs' || targetBaseUnit === 'bundle',
    };
  }

  // Match numeric + unit, e.g. "5kg", "5kg pack", "500 g", "750ml", "10 pack", "1.5 L", "6 pcs"
  const match = cleaned.match(
    /^(\d+(?:\.\d+)?)\s*(kg|kilo|kilos|g|gm|gms|grams|ml|l|liter|liters|litre|litres|pcs|pc|pieces|pack|packs|pkt|bottle|bottles|bundle|bundles|dozen|doz)(?:\s+(?:pack|bag|bottle|pkt))?$/i
  );

  if (!match) {
    return {
      packageSizeValue: 0,
      packageSizeUnit: cleaned,
      baseUnitsCount: 0,
      basePriceUnit: targetBaseUnit,
      isValid: false,
      error: `Unrecognized package size "${rawSizeText}". Use formats like 1kg, 500g, 5kg, 1L, 500ml, 10 pcs, or 1 bundle.`,
    };
  }

  const value = parseFloat(match[1]);
  const unitToken = match[2].toLowerCase();

  if (!Number.isFinite(value) || value <= 0 || value > 10000) {
    return {
      packageSizeValue: value,
      packageSizeUnit: unitToken,
      baseUnitsCount: 0,
      basePriceUnit: targetBaseUnit,
      isValid: false,
      error: 'Package size must be a positive number.',
    };
  }

  // Weight units -> base 'kg'
  if (unitToken === 'kg' || unitToken === 'kilo' || unitToken === 'kilos') {
    return {
      packageSizeValue: value,
      packageSizeUnit: 'kg',
      baseUnitsCount: value,
      basePriceUnit: 'kg',
      isValid: targetBaseUnit === 'kg',
      error: targetBaseUnit === 'kg' ? undefined : `Weight unit "${value}kg" does not match base unit "${targetBaseUnit}".`,
    };
  }

  if (unitToken === 'g' || unitToken === 'gm' || unitToken === 'gms' || unitToken === 'grams') {
    return {
      packageSizeValue: value,
      packageSizeUnit: 'g',
      baseUnitsCount: value / 1000,
      basePriceUnit: 'kg',
      isValid: targetBaseUnit === 'kg',
      error: targetBaseUnit === 'kg' ? undefined : `Weight unit "${value}g" does not match base unit "${targetBaseUnit}".`,
    };
  }

  // Volume units -> base 'L'
  if (unitToken === 'l' || unitToken === 'liter' || unitToken === 'liters' || unitToken === 'litre' || unitToken === 'litres') {
    return {
      packageSizeValue: value,
      packageSizeUnit: 'L',
      baseUnitsCount: value,
      basePriceUnit: 'L',
      isValid: targetBaseUnit === 'L' || targetBaseUnit === 'bottle',
      error:
        targetBaseUnit === 'L' || targetBaseUnit === 'bottle'
          ? undefined
          : `Volume unit "${value}L" does not match base unit "${targetBaseUnit}".`,
    };
  }

  if (unitToken === 'ml') {
    return {
      packageSizeValue: value,
      packageSizeUnit: 'ml',
      baseUnitsCount: value / 1000,
      basePriceUnit: 'L',
      isValid: targetBaseUnit === 'L' || targetBaseUnit === 'bottle',
      error:
        targetBaseUnit === 'L' || targetBaseUnit === 'bottle'
          ? undefined
          : `Volume unit "${value}ml" does not match base unit "${targetBaseUnit}".`,
    };
  }

  // Count units -> base 'pcs' or 'bundle' or 'pack'
  if (unitToken === 'dozen' || unitToken === 'doz') {
    return {
      packageSizeValue: value,
      packageSizeUnit: 'dozen',
      baseUnitsCount: value * 12,
      basePriceUnit: 'pcs',
      isValid: targetBaseUnit === 'pcs',
      error: targetBaseUnit === 'pcs' ? undefined : `Count unit "dozen" does not match "${targetBaseUnit}".`,
    };
  }

  if (unitToken === 'bundle' || unitToken === 'bundles') {
    return {
      packageSizeValue: value,
      packageSizeUnit: 'bundle',
      baseUnitsCount: value,
      basePriceUnit: 'bundle',
      isValid: targetBaseUnit === 'bundle' || targetBaseUnit === 'pcs',
    };
  }

  if (unitToken === 'bottle' || unitToken === 'bottles') {
    return {
      packageSizeValue: value,
      packageSizeUnit: 'bottle',
      baseUnitsCount: value,
      basePriceUnit: targetBaseUnit === 'L' ? 'L' : 'bottle',
      isValid: targetBaseUnit === 'L' || targetBaseUnit === 'bottle' || targetBaseUnit === 'pcs',
    };
  }

  if (unitToken === 'pack' || unitToken === 'packs' || unitToken === 'pkt') {
    // Standard Sri Lankan 10-egg pack if target is pcs, otherwise pack count
    const baseUnitsCount = targetBaseUnit === 'pcs' ? value * 10 : value;
    return {
      packageSizeValue: value,
      packageSizeUnit: 'pack',
      baseUnitsCount,
      basePriceUnit: targetBaseUnit,
      isValid: true,
    };
  }

  // pcs
  return {
    packageSizeValue: value,
    packageSizeUnit: 'pcs',
    baseUnitsCount: value,
    basePriceUnit: 'pcs',
    isValid: targetBaseUnit === 'pcs' || targetBaseUnit === 'bundle',
    error:
      targetBaseUnit === 'pcs' || targetBaseUnit === 'bundle'
        ? undefined
        : `Count unit "${value} pcs" does not match "${targetBaseUnit}".`,
  };
}

/**
 * Normalizes a package price (e.g. Rs. 1,150 for a 5kg pack -> Rs. 230/kg; Rs. 180 for 500g -> Rs. 360/kg).
 * Rejects non-positive, NaN, or unrealistically huge prices.
 */
export function normalizePackagePrice(
  packagePriceLkr: number,
  rawSizeText: string,
  targetBaseUnit: BasePriceUnit
): NormalizedPriceResult {
  if (!Number.isFinite(packagePriceLkr) || packagePriceLkr <= 0 || packagePriceLkr > 500_000) {
    return {
      packagePriceLkr: 0,
      packageSizeValue: 0,
      packageSizeUnit: rawSizeText,
      pricePerBaseUnit: 0,
      basePriceUnit: targetBaseUnit,
      isValid: false,
      error: 'Price must be a valid positive amount in LKR (1 – 500,000).',
    };
  }

  const parsed = parsePackageSize(rawSizeText, targetBaseUnit);
  if (!parsed.isValid || parsed.baseUnitsCount <= 0) {
    return {
      packagePriceLkr,
      packageSizeValue: parsed.packageSizeValue,
      packageSizeUnit: parsed.packageSizeUnit,
      pricePerBaseUnit: 0,
      basePriceUnit: targetBaseUnit,
      isValid: false,
      error: parsed.error || 'Invalid package size.',
    };
  }

  const rawRate = packagePriceLkr / parsed.baseUnitsCount;
  const pricePerBaseUnit = Math.round(rawRate * 100) / 100;

  return {
    packagePriceLkr: Math.round(packagePriceLkr * 100) / 100,
    packageSizeValue: parsed.packageSizeValue,
    packageSizeUnit: parsed.packageSizeUnit,
    pricePerBaseUnit,
    basePriceUnit: targetBaseUnit,
    isValid: true,
  };
}

export interface ProvenanceBadgeMeta {
  label: string;
  shortLabel: string;
  badgeClass: string;
  description: string;
}

/**
 * Canonical 6-tier data provenance display metadata.
 * Clearly separates verified, merchant-reported, community-reported, estimated, demo, and missing values.
 */
export function getProvenanceMeta(source: DataProvenance): ProvenanceBadgeMeta {
  switch (source) {
    case 'verified':
      return {
        label: 'Verified',
        shortLabel: 'Verified',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        description: 'Directly verified live data (e.g., Google Maps road route or verified partner audit).',
      };
    case 'merchant_reported':
      return {
        label: 'Merchant-Reported',
        shortLabel: 'Merchant',
        badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
        description: 'Submitted directly by a registered shop merchant in the Merchant Portal.',
      };
    case 'community_reported':
      return {
        label: 'Community-Reported',
        shortLabel: 'Receipt / Crowd',
        badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
        description: 'Confirmed by a verified shopper from a receipt or manual shop price survey.',
      };
    case 'estimated':
      return {
        label: 'Estimated',
        shortLabel: 'Estimated',
        badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
        description: 'Calculated estimate using configurable assumptions or fallback model.',
      };
    case 'demo':
      return {
        label: 'Demo Data',
        shortLabel: 'Demo',
        badgeClass: 'bg-stone-100 text-stone-700 border-stone-200',
        description: 'Demonstration baseline rate retained only where real shop price data is unavailable.',
      };
    case 'missing':
    default:
      return {
        label: 'Missing',
        shortLabel: 'Missing',
        badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
        description: 'No current price or stock available — never fabricated.',
      };
  }
}
