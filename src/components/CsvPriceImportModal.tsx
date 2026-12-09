import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  parseShopPricesCsv,
  ParsedCsvPriceRow,
  SAMPLE_PRICE_CSV,
} from '../utils/csvPriceImporter';
import { getProvenanceMeta } from '../utils/priceNormalization';
import { KandyStore } from '../utils/kandyRecommendations';

interface CsvPriceImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  knownStores: KandyStore[];
  defaultSource: 'merchant_reported' | 'community_reported';
  isSignedIn: boolean;
  onConfirmImport: (rows: ParsedCsvPriceRow[]) => Promise<void>;
}

export const CsvPriceImportModal: React.FC<CsvPriceImportModalProps> = ({
  isOpen,
  onClose,
  knownStores,
  defaultSource,
  isSignedIn,
  onConfirmImport,
}) => {
  const [csvText, setCsvText] = useState<string>('');
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => {
    if (!csvText.trim()) return null;
    return parseShopPricesCsv(
      csvText,
      defaultSource,
      knownStores.map((s) => ({
        id: s.id,
        placeId: s.placeId,
        name: s.name,
        shortName: s.shortName,
      }))
    );
  }, [csvText, defaultSource, knownStores]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setSaveError('CSV file must be smaller than 512 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setSaveError(null);
      setConfirmChecked(false);
    };
    reader.onerror = () => {
      setSaveError('Could not read the selected CSV file.');
    };
    reader.readAsText(file);
  };

  const handleConfirm = async () => {
    if (!parsed || parsed.validRows.length === 0 || !confirmChecked) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await onConfirmImport(parsed.validRows);
      setCsvText('');
      setConfirmChecked(false);
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save imported prices.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md bg-[#FAF9F5] rounded-t-3xl sm:rounded-3xl border border-stone-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-white border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFF4EB] text-[#C85200] flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Import Shop Prices (CSV)</h2>
              <p className="text-xs text-stone-500">
                Normalize pack sizes & verify before saving
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-600"
            aria-label="Close CSV importer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          <div className="bg-white border border-stone-200 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-700">
                Upload .csv file or paste rows
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCsvText(SAMPLE_PRICE_CSV);
                    setSaveError(null);
                    setConfirmChecked(false);
                  }}
                  className="text-[11px] font-semibold text-[#C85200] hover:underline"
                >
                  Load template
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-stone-900 text-white text-[11px] font-semibold flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" />
                  File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>
            </div>

            <textarea
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setConfirmChecked(false);
              }}
              rows={5}
              placeholder="shop_name,place_id,product_name,price_lkr,package_size,stock_status,source"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-[11px] font-mono text-stone-800 focus:outline-none focus:border-[#C85200]"
            />

            <p className="text-[11px] text-stone-500">
              Required columns: <span className="font-mono text-stone-700">shop_name, product_name, price_lkr, package_size</span>. Pack prices (e.g. 500g, 5kg, 10 pack) are normalized to canonical per-kg/L/pcs rates.
            </p>
          </div>

          {parsed && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-semibold text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {parsed.validRows.length} valid row{parsed.validRows.length === 1 ? '' : 's'}
                </span>
                {parsed.errors.length > 0 && (
                  <span className="font-semibold text-rose-700 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {parsed.errors.length} skipped
                  </span>
                )}
              </div>

              {parsed.errors.length > 0 && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5 space-y-1 max-h-28 overflow-y-auto">
                  {parsed.errors.slice(0, 6).map((err, idx) => (
                    <p key={idx} className="text-[11px] text-rose-800">
                      <span className="font-bold">Row {err.rowNumber}:</span> {err.reason}
                    </p>
                  ))}
                </div>
              )}

              {parsed.validRows.length > 0 && (
                <div className="bg-white border border-stone-200 rounded-2xl divide-y divide-stone-100 max-h-52 overflow-y-auto">
                  {parsed.validRows.map((row) => {
                    const prov = getProvenanceMeta(row.source);
                    return (
                      <div key={`${row.rowNumber}-${row.catalogId}`} className="p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-stone-900 truncate">
                            {row.canonicalName}
                          </div>
                          <div className="text-[11px] text-stone-500 truncate">
                            {row.shopLabel} · Rs. {row.packagePriceLkr.toLocaleString()} / {row.packageSizeValue} {row.packageSizeUnit}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-bold text-[#143B2A]">
                            Rs. {row.pricePerBaseUnit.toLocaleString()}/{row.basePriceUnit}
                          </div>
                          <span className={`inline-block mt-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded border ${prov.badgeClass}`}>
                            {prov.shortLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {parsed.validRows.length > 0 && (
                <label className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmChecked}
                    onChange={(e) => setConfirmChecked(e.target.checked)}
                    className="mt-0.5 accent-[#C85200]"
                  />
                  <span className="text-[11px] text-amber-950 leading-relaxed">
                    I confirm these prices were manually collected or verified for these Kandy shops and are not fabricated.
                    {!isSignedIn && ' (In Demo Mode, imported prices are applied locally until you sign in to sync to Firestore.)'}
                  </span>
                </label>
              )}
            </div>
          )}

          {saveError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 text-xs">
              {saveError}
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-white border-t border-stone-200 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-xs font-bold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!parsed || parsed.validRows.length === 0 || !confirmChecked || isSaving}
            onClick={handleConfirm}
            className="flex-1 py-2.5 rounded-xl bg-[#C85200] hover:bg-[#a94400] disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            {isSaving ? 'Saving...' : `Import ${parsed?.validRows.length || 0} Prices`}
          </button>
        </div>
      </div>
    </div>
  );
};
