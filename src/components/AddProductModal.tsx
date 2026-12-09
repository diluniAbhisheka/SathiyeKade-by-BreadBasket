import React, { useState } from 'react';
import { X, Plus, Package } from 'lucide-react';
import { MerchantProduct } from '../types';

interface AddProductModalProps {
  onClose: () => void;
  onAdd: (product: MerchantProduct) => void;
}

export const AddProductModal: React.FC<AddProductModalProps> = ({ onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Fresh Produce');
  const [price, setPrice] = useState<number>(200);
  const [unit, setUnit] = useState('per kg');
  const [stock, setStock] = useState<number>(20);
  const [icon, setIcon] = useState('🥦');

  const categories = ['Fresh Produce', 'Grains & Staples', 'Pulses & Grains', 'Dairy & Eggs', 'Spices & Condiments'];
  const emojis = ['🥦', '🥔', '🍋', '🧄', '🐟', '🌶️', '🥬', '🍚', '🥖'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newProd: MerchantProduct = {
      id: `m-${Date.now()}`,
      name: name.trim(),
      category,
      price: Number(price) || 100,
      unit,
      lastUpdated: 'Just now',
      stockCount: Number(stock) || 10,
      stockStatus: Number(stock) > 5 ? 'in_stock' : Number(stock) > 0 ? 'low_stock' : 'out_of_stock',
      icon,
    };

    onAdd(newProd);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-stone-200">
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800 font-bold text-sm">
              <Package className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-bold text-stone-900 text-sm">Add New Product</h3>
              <p className="text-[11px] text-stone-500">Publish to your daily rate board</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-left">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Select Icon</label>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {emojis.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setIcon(em)}
                  className={`h-8 w-8 shrink-0 rounded-lg text-base flex items-center justify-center border transition ${
                    icon === em ? 'border-amber-600 bg-amber-50 shadow-xs' : 'border-stone-200 bg-stone-50'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Product Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs focus:border-amber-600 focus:outline-none"
              placeholder="e.g. Bandakka (Okra)"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-2 py-2 text-xs focus:border-amber-600 focus:outline-none bg-white"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-2 py-2 text-xs focus:border-amber-600 focus:outline-none bg-white"
              >
                <option value="per kg">per kg</option>
                <option value="per pcs">per pcs</option>
                <option value="per pack">per pack</option>
                <option value="per 500g">per 500g</option>
                <option value="per 100g">per 100g</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Retail Price (LKR)</label>
              <input
                type="number"
                required
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs focus:border-amber-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Initial Stock</label>
              <input
                type="number"
                required
                value={stock}
                onChange={(e) => setStock(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs focus:border-amber-600 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 py-3 text-xs font-semibold text-white shadow-md active:scale-98 transition"
          >
            <Plus className="h-4 w-4" />
            Save &amp; Broadcast Rate
          </button>
        </form>
      </div>
    </div>
  );
};
