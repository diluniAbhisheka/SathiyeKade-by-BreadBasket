import React, { useState, useRef } from 'react';
import { X, Camera, Upload, Sparkles, Check, Image as ImageIcon, Tag } from 'lucide-react';

interface BroadcastStoryModalProps {
  onClose: () => void;
  onBroadcast: (story: {
    title: string;
    desc: string;
    rate: string;
    icon: string;
    imageUrl?: string;
    isFlier?: boolean;
  }) => void;
}

// High-quality SVG/CSS mock promotional fliers for instant demonstration
const SAMPLE_FLIERS = [
  {
    id: 'flier-1',
    title: 'Weekend Produce Special - 20% Off',
    caption: 'Fresh Nuwara Eliya carrots, leeks & vine tomatoes. Direct hill country batch!',
    rate: '20% OFF Produce',
    icon: '🥕',
    previewGradient: 'from-emerald-700 via-teal-800 to-stone-900',
    tag: 'WEEKEND SPECIAL',
  },
  {
    id: 'flier-2',
    title: 'Fresh Coconut & Dhal Wholesale Rate',
    caption: 'Unloading 200+ Kurunegala fresh coconuts and Mysore dhal today at retail counter.',
    rate: 'LKR 115 / Coconut',
    icon: '🥥',
    previewGradient: 'from-amber-800 via-orange-900 to-stone-900',
    tag: 'WHOLESALE BATCH',
  },
  {
    id: 'flier-3',
    title: 'Litro/Laugfs Gas Available Today',
    caption: '12.5kg & 5kg cooking gas cylinders restocked. Verified government MRP rates.',
    rate: 'MRP LKR 3,690',
    icon: '🔥',
    previewGradient: 'from-blue-900 via-indigo-950 to-stone-900',
    tag: 'GAS RESTOCKED',
  },
];

export const BroadcastStoryModal: React.FC<BroadcastStoryModalProps> = ({ onClose, onBroadcast }) => {
  const [selectedFlierSample, setSelectedFlierSample] = useState(SAMPLE_FLIERS[0]);
  const [flierTitle, setFlierTitle] = useState('Weekend Produce Special - 20% Off');
  const [flierCaption, setFlierCaption] = useState('Fresh Nuwara Eliya carrots, leeks & vine tomatoes. Direct hill country batch!');
  const [flierRate, setFlierRate] = useState('20% OFF Fresh Produce');
  const [customImageUri, setCustomImageUri] = useState<string | null>(null);
  const [selectedIcon, setSelectedIcon] = useState('🥕');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCustomImageUri(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSelectSample = (sample: typeof SAMPLE_FLIERS[0]) => {
    setSelectedFlierSample(sample);
    setFlierTitle(sample.title);
    setFlierCaption(sample.caption);
    setFlierRate(sample.rate);
    setSelectedIcon(sample.icon);
    setCustomImageUri(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-stone-200 my-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-100 text-orange-800 font-bold text-base">
              📢
            </span>
            <div>
              <h3 className="font-extrabold text-stone-900 text-sm">Post Fresh Stock &amp; Flier</h3>
              <p className="text-[10px] text-stone-500">Broadcasts to 1,200+ nearby Kandy shoppers</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-left">
          {/* Section: Dedicated file-upload/camera mock interface */}
          <div>
            <label className="block text-xs font-bold text-stone-800 mb-1.5">
              Upload Promotional Flier or Fresh Stock Photo
            </label>
            
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-stone-300 hover:border-[#8B3A2B] bg-[#FAF9F5] rounded-2xl p-4 text-center cursor-pointer transition group"
            >
              <div className="mx-auto h-10 w-10 rounded-full bg-orange-50 group-hover:bg-orange-100 text-[#8B3A2B] flex items-center justify-center mb-1.5 transition">
                <Camera className="h-5 w-5" />
              </div>
              <p className="text-xs font-bold text-stone-800">
                Tap to snap photo or upload flier
              </p>
              <p className="text-[10px] text-stone-400 mt-0.5">
                PNG, JPG or phone camera • Auto-optimized for story format
              </p>
            </div>

            {/* Quick Sample Presets */}
            <div className="mt-2">
              <span className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider block mb-1">
                Or choose sample promotional flier:
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {SAMPLE_FLIERS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSample(s)}
                    className={`rounded-xl p-1.5 text-[11px] font-semibold border flex flex-col items-center gap-0.5 transition ${
                      selectedFlierSample.id === s.id && !customImageUri
                        ? 'border-[#8B3A2B] bg-orange-50/70 text-[#8B3A2B] font-bold shadow-2xs'
                        : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <span className="text-base">{s.icon}</span>
                    <span className="truncate w-full text-center text-[10px]">{s.tag}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section: Visual Thumbnail Preview Box */}
          <div>
            <label className="block text-xs font-bold text-stone-800 mb-1">
              Visual Thumbnail Preview (Shopper View)
            </label>
            <div className="rounded-2xl overflow-hidden border border-stone-300 bg-stone-900 shadow-md relative">
              {customImageUri ? (
                <div className="relative h-36 w-full overflow-hidden bg-stone-950 flex items-center justify-center">
                  <img
                    src={customImageUri}
                    alt="Flier Preview"
                    className="h-full w-full object-cover opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                </div>
              ) : (
                <div
                  className={`h-36 w-full bg-gradient-to-br ${selectedFlierSample.previewGradient} p-4 flex flex-col justify-between text-white relative overflow-hidden`}
                >
                  <div className="absolute -right-2 -bottom-2 text-7xl opacity-20 select-none">
                    {selectedIcon}
                  </div>
                  <div className="flex justify-between items-start z-10">
                    <span className="rounded-md bg-amber-400 text-stone-950 font-extrabold text-[9px] px-2 py-0.5 uppercase tracking-wide shadow-xs">
                      {selectedFlierSample.tag}
                    </span>
                    <span className="rounded-full bg-white/20 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5">
                      Kamal's Kade
                    </span>
                  </div>

                  <div className="z-10 mt-auto">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{selectedIcon}</span>
                      <h4 className="font-extrabold text-sm leading-tight drop-shadow-xs line-clamp-1">
                        {flierTitle || 'Weekend Produce Special'}
                      </h4>
                    </div>
                    <p className="text-[10px] text-stone-200 mt-1 line-clamp-1 drop-shadow-xs">
                      {flierCaption}
                    </p>
                  </div>
                </div>
              )}

              {/* Bottom bar of flier card preview */}
              <div className="bg-stone-950 px-3 py-2 flex items-center justify-between text-[11px] border-t border-stone-800">
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <Tag className="h-3 w-3" />
                  {flierRate || 'Special Offer'}
                </span>
                <span className="text-[10px] text-stone-400">Katugastota, Kandy</span>
              </div>
            </div>
          </div>

          {/* Section: Input for Flier Title / Caption */}
          <div>
            <label className="block text-xs font-bold text-stone-800 mb-1">
              Flier Title / Caption
            </label>
            <input
              type="text"
              value={flierTitle}
              onChange={(e) => setFlierTitle(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#8B3A2B] focus:outline-none shadow-2xs font-semibold text-stone-900"
              placeholder="e.g. Weekend Produce Special - 20% Off"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-800 mb-1">
              Freshness Note or Offer Description
            </label>
            <textarea
              value={flierCaption}
              onChange={(e) => setFlierCaption(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#8B3A2B] focus:outline-none shadow-2xs text-stone-700"
              placeholder="Describe origin, freshness condition, or weekend discounts..."
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-800 mb-1">
              Promotional Rate / Discount Tag
            </label>
            <input
              type="text"
              value={flierRate}
              onChange={(e) => setFlierRate(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#8B3A2B] focus:outline-none shadow-2xs font-medium text-stone-800"
              placeholder="e.g. 20% OFF or LKR 240 / kg"
            />
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
            <span>Fliers are delivered immediately into neighborhood shoppers' top story banner!</span>
          </div>
        </div>

        {/* Action Button: Publish Flier to Nearby Shoppers */}
        <div className="mt-5">
          <button
            onClick={() => {
              onBroadcast({
                title: flierTitle || 'Special Fresh Stock Flier',
                desc: flierCaption || 'Fresh neighborhood batch ready at store counter.',
                rate: flierRate || 'Special Rate',
                icon: selectedIcon,
                imageUrl: customImageUri || undefined,
                isFlier: true,
              });
              onClose();
            }}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#8B3A2B] hover:bg-[#722F22] py-3.5 text-xs font-bold text-white shadow-md active:scale-98 transition"
          >
            <Upload className="h-4 w-4" />
            <span>Publish Flier to Nearby Shoppers</span>
          </button>
        </div>
      </div>
    </div>
  );
};
