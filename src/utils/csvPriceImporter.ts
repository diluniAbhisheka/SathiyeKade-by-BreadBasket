import { ShopPriceRecord } from '../types';
import { matchGroceryInput } from './productMatcher';
import { normalizePackagePrice } from './priceNormalization';

export interface ParsedCsvPriceRow {
  rowNumber: number;
  shopLabel: string;
  shopId: string;
  placeId?: string;
  rawProductName: string;
  catalogId: string;
  canonicalName: string;
  packagePriceLkr: number;
  packageSizeValue: number;
  packageSizeUnit: string;
  pricePerBaseUnit: number;
  basePriceUnit: ShopPriceRecord['basePriceUnit'];
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  source: 'verified' | 'merchant_reported' | 'community_reported';
  matchConfidence: 'exact' | 'high' | 'uncertain' | 'unmatched';
}

export interface CsvRowError {
  rowNumber: number;
  rawLine: string;
  reason: string;
}

export interface CsvImportParseResult {
  validRows: ParsedCsvPriceRow[];
  errors: CsvRowError[];
  totalDataRows: number;
}

export const SAMPLE_PRICE_CSV = `shop_name,place_id,product_name,price_lkr,package_size,stock_status,source
Kamal's Kade,,Keeri Samba Rice,1120,5kg,in_stock,merchant_reported
Kamal's Kade,,Fresh Coconut,125,1 pcs,in_stock,merchant_reported
Kamal's Kade,,Red Mysoor Dhal,170,500g,in_stock,merchant_reported
Kamal's Kade,,Local Red Onions,195,500g,low_stock,merchant_reported
Cargills Food City Peradeniya,,Nuwara Eliya Carrots,210,500g,in_stock,community_reported
Cargills Food City Peradeniya,,Farm Fresh Eggs,360,10 pack,in_stock,community_reported`;

/**
 * Splits a single CSV line respecting quoted fields and escaped quotes ("").
 */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

function slugifyShopId(shopLabel: string, placeId?: string): string {
  if (placeId && placeId.trim().length > 0) return placeId.trim();
  const slug = shopLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return slug || 'unknown-shop';
}

function normalizeStockStatus(raw: string): 'in_stock' | 'low_stock' | 'out_of_stock' | null {
  const s = (raw || 'in_stock').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!s || s === 'in_stock' || s === 'available' || s === 'yes' || s === 'true') return 'in_stock';
  if (s === 'low_stock' || s === 'low' || s === 'limited') return 'low_stock';
  if (s === 'out_of_stock' || s === 'unavailable' || s === 'no' || s === 'false' || s === '0') {
    return 'out_of_stock';
  }
  return null;
}

function normalizeCsvSource(
  raw: string,
  defaultSource: 'verified' | 'merchant_reported' | 'community_reported'
): 'verified' | 'merchant_reported' | 'community_reported' {
  const s = (raw || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (s === 'verified') return 'verified';
  if (s === 'merchant_reported' || s === 'merchant') return 'merchant_reported';
  if (s === 'community_reported' || s === 'community' || s === 'receipt') return 'community_reported';
  return defaultSource;
}

/**
 * Parses and strictly validates a manually collected shop price CSV.
 * Required columns: shop_name, product_name, price_lkr, package_size
 * Optional columns: place_id, stock_status, source
 */
export function parseShopPricesCsv(
  csvText: string,
  defaultSource: 'verified' | 'merchant_reported' | 'community_reported' = 'community_reported',
  knownShopsByNameOrId: Array<{ id: string; placeId?: string; name: string; shortName?: string }> = []
): CsvImportParseResult {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length < 2) {
    return {
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          rawLine: lines[0] || '',
          reason: 'CSV must include a header row and at least one price data row.',
        },
      ],
      totalDataRows: 0,
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  const colIdx = {
    shopName: headers.findIndex((h) => h === 'shop_name' || h === 'store_name' || h === 'shop'),
    placeId: headers.findIndex((h) => h === 'place_id' || h === 'shop_id'),
    productName: headers.findIndex((h) => h === 'product_name' || h === 'item' || h === 'product'),
    priceLkr: headers.findIndex((h) => h === 'price_lkr' || h === 'price' || h === 'amount_lkr'),
    packageSize: headers.findIndex((h) => h === 'package_size' || h === 'size' || h === 'unit'),
    stockStatus: headers.findIndex((h) => h === 'stock_status' || h === 'stock' || h === 'availability'),
    source: headers.findIndex((h) => h === 'source' || h === 'provenance'),
  };

  if (colIdx.shopName < 0 || colIdx.productName < 0 || colIdx.priceLkr < 0 || colIdx.packageSize < 0) {
    return {
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          rawLine: lines[0],
          reason:
            'Missing required CSV headers. Required: shop_name, product_name, price_lkr, package_size.',
        },
      ],
      totalDataRows: Math.max(0, lines.length - 1),
    };
  }

  const validRows: ParsedCsvPriceRow[] = [];
  const errors: CsvRowError[] = [];

  for (let i = 1; i < Math.min(lines.length, 201); i++) {
    const rawLine = lines[i];
    const rowNumber = i + 1;
    const cols = splitCsvLine(rawLine);

    const shopLabel = (cols[colIdx.shopName] || '').trim().slice(0, 120);
    const explicitPlaceId = colIdx.placeId >= 0 ? (cols[colIdx.placeId] || '').trim().slice(0, 128) : '';
    const rawProductName = (cols[colIdx.productName] || '').trim().slice(0, 120);
    const rawPriceStr = (cols[colIdx.priceLkr] || '')
      .trim()
      .replace(/^(?:rs\.?|lkr)\s*/i, '')
      .replace(/,/g, '');
    const packageSizeRaw = (cols[colIdx.packageSize] || '').trim().slice(0, 40);
    const rawStock = colIdx.stockStatus >= 0 ? cols[colIdx.stockStatus] || '' : 'in_stock';
    const rawSource = colIdx.source >= 0 ? cols[colIdx.source] || '' : '';

    if (!shopLabel) {
      errors.push({ rowNumber, rawLine, reason: 'Missing shop_name.' });
      continue;
    }
    if (!rawProductName) {
      errors.push({ rowNumber, rawLine, reason: 'Missing product_name.' });
      continue;
    }

    const packagePriceLkr = parseFloat(rawPriceStr);
    if (!Number.isFinite(packagePriceLkr) || packagePriceLkr <= 0) {
      errors.push({ rowNumber, rawLine, reason: `Invalid price_lkr "${cols[colIdx.priceLkr] || ''}".` });
      continue;
    }

    const stockStatus = normalizeStockStatus(rawStock);
    if (!stockStatus) {
      errors.push({
        rowNumber,
        rawLine,
        reason: `Invalid stock_status "${rawStock}". Use in_stock, low_stock, or out_of_stock.`,
      });
      continue;
    }

    const match = matchGroceryInput(rawProductName);
    if (!match.catalogId) {
      errors.push({
        rowNumber,
        rawLine,
        reason: `Product "${rawProductName}" did not match the Kandy catalog (cannot normalize uncataloged item).`,
      });
      continue;
    }

    const normalized = normalizePackagePrice(packagePriceLkr, packageSizeRaw, match.priceUnit);
    if (!normalized.isValid) {
      errors.push({
        rowNumber,
        rawLine,
        reason: normalized.error || `Could not normalize package size "${packageSizeRaw}".`,
      });
      continue;
    }

    // Resolve known shop id / placeId if the shop name matches a discovered or baseline Kandy shop
    const lowerShop = shopLabel.toLowerCase();
    const matchedShop = knownShopsByNameOrId.find(
      (s) =>
        (explicitPlaceId && (s.placeId === explicitPlaceId || s.id === explicitPlaceId)) ||
        s.name.toLowerCase() === lowerShop ||
        (s.shortName && s.shortName.toLowerCase() === lowerShop) ||
        s.name.toLowerCase().includes(lowerShop) ||
        lowerShop.includes((s.shortName || s.name).toLowerCase())
    );

    const placeId = explicitPlaceId || matchedShop?.placeId || undefined;
    const shopId = matchedShop?.id || slugifyShopId(shopLabel, placeId);

    validRows.push({
      rowNumber,
      shopLabel: matchedShop?.name || shopLabel,
      shopId,
      placeId,
      rawProductName,
      catalogId: match.catalogId,
      canonicalName: match.canonicalName,
      packagePriceLkr: normalized.packagePriceLkr,
      packageSizeValue: normalized.packageSizeValue,
      packageSizeUnit: normalized.packageSizeUnit,
      pricePerBaseUnit: normalized.pricePerBaseUnit,
      basePriceUnit: match.priceUnit,
      stockStatus,
      source: normalizeCsvSource(rawSource, defaultSource),
      matchConfidence: match.matchConfidence,
    });
  }

  return {
    validRows,
    errors,
    totalDataRows: Math.max(0, lines.length - 1),
  };
}
