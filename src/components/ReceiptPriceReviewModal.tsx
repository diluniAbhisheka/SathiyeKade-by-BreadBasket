import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Receipt, Store, X } from 'lucide-react';
import { ExtractedGroceryItem, ShopPriceRecord } from '../types';
import { matchGroceryInput } from '../utils/productMatcher';
import { normalizePackagePrice } from '../utils/priceNormalization';
import { KandyStore } from '../utils/kandyRecommendations';

export interface ConfirmedReceiptPriceRow {
  shopId: string;
  placeId?: string;
  shopLabel: string;
  catalogId: string;
  productName: string;
  packagePriceLkr: number;
  packageSizeValue: number;
  packageSizeUnit: string;
  pricePerBaseUnit: number;
  basePriceUnit: ShopPriceRecord['basePriceUnit'];
  stockStatus: 'in_stock';
}

interface ReceiptPriceReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  receiptStoreName?: string;
  receiptDate?: string;
  extractedItems: ExtractedGroceryItem[];
  knownStores: KandyStore[];
  isSignedIn: boolean;
  onConfirmSubmit: (payload: {
    shopId: string;
    placeId?: string;
    shopLabel: string;
    receiptDate?: string;
    rows: ConfirmedReceiptPriceRow[];
  }) => Promise<void>;
}

interface EditableReceiptRow {
  id: string;
  included: boolean;
  rawName: string;
  catalogId: string | null;
  canonicalName: string;
  basePriceUnit: ShopPriceRecord['basePriceUnit'];
  packagePriceStr: string;
  packageSizeStr: string;
}

export const ReceiptPriceReviewModal: React.FC<ReceiptPriceReviewModalProps> = ({
  isOpen,
  onClose,
  receiptStoreName,
  receiptDate,
  extractedItems,
  knownStores,
  isSignedIn,
  onConfirmSubmit,
}) => {
  const initialShopId = useMemo(() => {
    if (receiptStoreName) {
      const lower = receiptStoreName.toLowerCase();
      const hit = knownStores.find(
        (s) =>
          s.name.toLowerCase().includes(lower) ||
          lower.includes(s.shortName.toLowerCase())
      );
      if (hit) return hit.id;
    }
    return knownStores[0]?.id || 'cargills-peradeniya';
  }, [receiptStoreName, knownStores]);

  const [selectedShopId, setSelectedShopId] = useState(initialShopId);
  const [confirmAccurate, setConfirmAccurate] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [rows, setRows] = useState<EditableReceiptRow[]>(() =>
    extractedItems.map((item, idx) => {
      const match = matchGroceryInput(item.normalizedName || item.rawText, item.quantity, item.unit);
      const printedPrice = item.lineTotalLkr ?? item.unitPriceLkr;
      const defaultPack =
        item.packageSizeText ||
        (item.quantity !== 1 ? `${item.quantity} ${item.unit}` : item.unit);
      return {
        id: `rcpt-row-${idx}`,
        included: Boolean(match.catalogId && printedPrice && printedPrice > 0),
        rawName: item.rawText || item.normalizedName,
        catalogId: match.catalogId,
        canonicalName: match.canonicalName,
        basePriceUnit: match.priceUnit,
        packagePriceStr: printedPrice ? String(printedPrice) : '',
        packageSizeStr: defaultPack || match.priceUnit,
      };
    })
  );

  if (!isOpen) return null;

  const selectedStore = knownStores.find((s) => s.id === selectedShopId) || knownStores[0];

  const evaluatedRows = rows.map((row) => {
    const priceNum = parseFloat(row.packagePriceStr);
    const normalized =
      row.catalogId && Number.isFinite(priceNum) && priceNum > 0
        ? normalizePackagePrice(priceNum, row.packageSizeStr, row.basePriceUnit)
        : null;
    return { row, normalized };
  });

  const validIncludedRows = evaluatedRows.filter(
    ({ row, normalized }) => row.included && row.catalogId && normalized?.isValid
  );

  const handleSubmit = async () => {
    if (!selectedStore || !confirmAccurate || validIncludedRows.length === 0) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const confirmedRows: ConfirmedReceiptPriceRow[] = validIncludedRows.map(
        ({ row, normalized }) => ({
          shopId: selectedStore.placeId || selectedStore.id,
          placeId: selectedStore.placeId,
          shopLabel: selectedStore.name,
          catalogId: row.catalogId!,
          productName: row.canonicalName,
          packagePriceLkr: normalized!.packagePriceLkr,
          packageSizeValue: normalized!.packageSizeValue,
          packageSizeUnit: normalized!.packageSizeUnit,
          pricePerBaseUnit: normalized!.pricePerBaseUnit,
          basePriceUnit: row.basePriceUnit,
          stockStatus: 'in_stock',
        })
      );

      await onConfirmSubmit({
        shopId: selectedStore.placeId || selectedStore.id,
        placeId: selectedStore.placeId,
        shopLabel: selectedStore.name,
        receiptDate,
        rows: confirmedRows,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit receipt prices.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md bg-[#FAF9F5] rounded-t-3xl sm:rounded-3xl border border-stone-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-white border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Confirm Receipt Prices</h2>
              <p className="text-xs text-stone-500">
                Mandatory review before saving as Community-Reported
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-600"
            aria-label="Close receipt review"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          <div className="bg-white border border-stone-200 rounded-2xl p-3.5 space-y-2">
            <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5 text-[#C85200]" />
              Kandy Shop on Receipt
            </label>
            {receiptStoreName && (
              <p className="text-[11px] text-stone-500">
                Detected header: <span className="font-semibold text-stone-700">{receiptStoreName}</span>
                {receiptDate ? ` · ${receiptDate}` : ''}
              </p>
            )}
            <select
              value={selectedShopId}
              onChange={(e) => setSelectedShopId(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-800"
            >
              {knownStores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.isLivePlace ? '(Google Places)' : '(Kandy Baseline)'}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            {evaluatedRows.map(({ row, normalized }, idx) => (
              <div
                key={row.id}
                className={`bg-white border rounded-2xl p-3 space-y-2 ${
                  row.included ? 'border-sky-300' : 'border-stone-200 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={row.included}
                      disabled={!row.catalogId}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, included: checked } : r))
                        );
                      }}
                      className="mt-1 accent-[#C85200]"
                    />
                    <div>
                      <div className="text-xs font-bold text-stone-900">{row.canonicalName}</div>
                      <div className="text-[10px] text-stone-500">Receipt text: {row.rawName}</div>
                    </div>
                  </label>
                  {normalized?.isValid ? (
                    <span className="text-[11px] font-bold text-[#143B2A] shrink-0">
                      Rs. {normalized.pricePerBaseUnit}/{row.basePriceUnit}
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-amber-700 shrink-0">
                      {row.catalogId ? 'Enter price' : 'Unmatched'}
                    </span>
                  )}
                </div>

                {row.catalogId && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-stone-500 block mb-0.5">
                        Receipt Price (Rs.)
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="0.5"
                        value={row.packagePriceStr}
                        onChange={(e) => {
                          const v = e.target.value;
                          setRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, packagePriceStr: v, included: Number(v) > 0 } : r
                            )
                          );
                        }}
                        placeholder="e.g. 240"
                        className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-900"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-stone-500 block mb-0.5">
                        Pack Size ({row.basePriceUnit} base)
                      </label>
                      <input
                        type="text"
                        value={row.packageSizeStr}
                        onChange={(e) => {
                          const v = e.target.value;
                          setRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, packageSizeStr: v } : r))
                          );
                        }}
                        placeholder="e.g. 500g, 5kg, 1 pcs"
                        className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-900"
                      />
                    </div>
                  </div>
                )}

                {row.included && normalized && !normalized.isValid && (
                  <p className="text-[11px] text-rose-700 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {normalized.error}
                  </p>
                )}
              </div>
            ))}
          </div>

          <label className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmAccurate}
              onChange={(e) => setConfirmAccurate(e.target.checked)}
              className="mt-0.5 accent-[#C85200]"
            />
            <span className="text-[11px] text-amber-950 leading-relaxed">
              I have checked the extracted prices and pack sizes against my printed receipt. Save them as{' '}
              <strong>Community-Reported</strong> prices.
              {!isSignedIn && ' (Demo Mode saves locally for this session; sign in to publish to Firestore.)'}
            </span>
          </label>

          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 text-xs">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-white border-t border-stone-200 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-xs font-bold"
          >
            Skip Prices
          </button>
          <button
            type="button"
            disabled={!confirmAccurate || validIncludedRows.length === 0 || isSaving}
            onClick={handleSubmit}
            className="flex-1 py-2.5 rounded-xl bg-[#143B2A] hover:bg-[#0f2e20] disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            {isSaving ? 'Publishing...' : `Confirm ${validIncludedRows.length} Prices`}
          </button>
        </div>
      </div>
    </div>
  );
};
