import React, { useState } from 'react';
import { X, Check, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { GroceryItem } from '../types';
import { normalizeToBaseQuantity, PRODUCT_CATALOG } from '../utils/productMatcher';

interface EditMatchModalProps {
  item: GroceryItem | null;
  onClose: () => void;
  onSave: (updated: GroceryItem) => void;
}

export const EditMatchModal: React.FC<EditMatchModalProps> = ({ item, onClose, onSave }) => {
  if (!item) return null;

  const [catalogId, setCatalogId] = useState(item.catalogId || '');
  const [name, setName] = useState(item.name);
  const [category, setCategory] = useState(item.category);
  const [icon, setIcon] = useState(item.icon);
  const [priceUnit, setPriceUnit] = useState<NonNullable<GroceryItem['priceUnit']>>(
    item.priceUnit || 'kg'
  );
  const [quantity, setQuantity] = useState(item.quantity);
  const [unit, setUnit] = useState(item.unit);

  const units = ['pcs', 'kg', '5kg pack', '500g', '250g', '100g', 'g', 'L', 'ml', 'pack', 'bottle', 'bundle', 'dozen'];

  const handleCatalogSelect = (selectedId: string) => {
    setCatalogId(selectedId);
    const found = PRODUCT_CATALOG.find((p) => p.id === selectedId);
    if (found) {
      setName(found.canonicalName);
      setCategory(found.category);
      setIcon(found.icon);
      setPriceUnit(found.priceUnit);
    }
  };

  const handleSave = () => {
    const safeQty = Number(quantity) > 0 ? Number(quantity) : 1;
    const normalizedBaseQty = normalizeToBaseQuantity(safeQty, unit, priceUnit);

    onSave({
      ...item,
      catalogId: catalogId || undefined,
      name: name.trim() || item.name,
      category,
      icon,
      priceUnit,
      quantity: safeQty,
      unit,
      normalizedBaseQty,
      matchConfidence: catalogId ? 'exact' : 'unmatched',
      needsConfirmation: !catalogId,
      matchReason: catalogId
        ? undefined
        : 'Custom unmatched item — store prices will be shown as missing.',
      updatedAtIso: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-stone-200">
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{icon}</span>
            <div>
              <h3 className="font-bold text-stone-900 text-sm">Confirm &amp; Edit Product Match</h3>
              <p className="text-[11px] text-stone-500">Original input: &ldquo;{item.inputRaw || item.name}&rdquo;</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-left">
          {item.needsConfirmation && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 flex items-start gap-2 text-[11px] text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{item.matchReason || 'Please verify this catalog match and unit before comparing store prices.'}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Kandy Catalog Product Match
            </label>
            <select
              value={catalogId}
              onChange={(e) => handleCatalogSelect(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs bg-white focus:border-[#C85200] focus:outline-none"
            >
              <option value="">Custom item (unmatched — prices marked missing)</option>
              {PRODUCT_CATALOG.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.icon} {cat.canonicalName} ({cat.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Standardized Market Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs focus:border-[#C85200] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Quantity</label>
              <input
                type="number"
                step="0.25"
                min={0.1}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(0.1, Number(e.target.value)))}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs focus:border-[#C85200] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-2 py-2 text-xs focus:border-[#C85200] focus:outline-none bg-white"
              >
                {units.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 flex items-center justify-between text-[11px] text-stone-600">
            <span>Normalized pricing quantity:</span>
            <span className="font-extrabold text-stone-900">
              {normalizeToBaseQuantity(Number(quantity) || 1, unit, priceUnit)} {priceUnit}
            </span>
          </div>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            onClick={handleSave}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#C85200] hover:bg-[#B04700] py-3 text-xs font-bold text-white shadow-md active:scale-98 transition"
          >
            {catalogId ? <CheckCircle2 className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            {catalogId ? 'Confirm Catalog Match & Save' : 'Save Custom Item'}
          </button>
        </div>
      </div>
    </div>
  );
};
