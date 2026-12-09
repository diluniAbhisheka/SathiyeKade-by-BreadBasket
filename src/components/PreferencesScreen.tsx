import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  Check,
  Clock,
  CreditCard,
  Edit2,
  FileText,
  Leaf,
  Percent,
  Route,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import { GroceryItem } from '../types';

export interface PriorityOption {
  id: string;
  title: string;
  label: string;
  icon: React.ReactNode;
}

interface PreferencesScreenProps {
  groceryList: GroceryItem[];
  originLocation: string;
  destinationLocation: string;
  onUpdateLocations: (origin: string, destination: string) => void;
  selectedPriorities: string[];
  onTogglePriority: (priorityId: string) => void;
  timeLimit: '20 min' | '45 min' | 'No rush';
  setTimeLimit: (time: '20 min' | '45 min' | 'No rush') => void;
  underBudgetToggle: boolean;
  setUnderBudgetToggle: (val: boolean) => void;
  onBack: () => void;
  onFindBestOption: () => void;
}

export const PRIORITY_OPTIONS: PriorityOption[] = [
  {
    id: 'card',
    title: 'Card payment',
    label: 'Credit / Debit / Contactless',
    icon: <CreditCard className="h-5 w-5" />,
  },
  {
    id: 'promotions',
    title: 'Promotions & deals',
    label: 'Active card discounts today',
    icon: <Percent className="h-5 w-5" />,
  },
  {
    id: 'money',
    title: 'Save money',
    label: 'Lower total basket cost',
    icon: <Tag className="h-5 w-5" />,
  },
  {
    id: 'time',
    title: 'Save time',
    label: 'Finish shopping faster',
    icon: <Clock className="h-5 w-5" />,
  },
  {
    id: 'crowds',
    title: 'Avoid crowds',
    label: 'Shorter queues',
    icon: <Users className="h-5 w-5" />,
  },
  {
    id: 'parking',
    title: 'Easy parking',
    label: 'Less hassle',
    icon: <Car className="h-5 w-5" />,
  },
  {
    id: 'freshness',
    title: 'Fresh items',
    label: 'Quality matters',
    icon: <Leaf className="h-5 w-5" />,
  },
  {
    id: 'stops',
    title: 'Fewer stops',
    label: 'One simple trip',
    icon: <Route className="h-5 w-5" />,
  },
];

export function PreferencesScreen({
  groceryList,
  originLocation,
  destinationLocation,
  onUpdateLocations,
  selectedPriorities,
  onTogglePriority,
  timeLimit,
  setTimeLimit,
  underBudgetToggle,
  setUnderBudgetToggle,
  onBack,
  onFindBestOption,
}: PreferencesScreenProps) {
  const [isEditingTrip, setIsEditingTrip] = useState(false);
  const [tempOrigin, setTempOrigin] = useState(originLocation);
  const [tempDest, setTempDest] = useState(destinationLocation);

  const handleSaveLocations = (e: React.FormEvent) => {
    e.preventDefault();
    if (tempOrigin.trim() && tempDest.trim()) {
      onUpdateLocations(tempOrigin.trim(), tempDest.trim());
      setIsEditingTrip(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#FAF9F5] overflow-y-auto pb-44">
      {/* Header */}
      <div className="p-4 bg-white border-b border-stone-200/70 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="h-9 w-9 rounded-full border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-50 transition active:scale-95"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-base font-black text-stone-900 tracking-tight">
              What matters today?
            </h1>
            <p className="text-[11px] text-stone-500 leading-snug mt-0.5">
              Your best shop depends on your day. Adjust your saved priorities anytime.
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4 max-w-md mx-auto w-full">
        {/* Top Context Summary Card */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-xs">
          {!isEditingTrip ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-[#FFF4EB] border border-[#C85200]/20 flex items-center justify-center text-[#C85200] shrink-0">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-900">
                    {groceryList.length} items · Starting at {originLocation}
                  </p>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Destination: {destinationLocation}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setTempOrigin(originLocation);
                  setTempDest(destinationLocation);
                  setIsEditingTrip(true);
                }}
                className="h-8 w-8 rounded-full hover:bg-stone-100 flex items-center justify-center text-stone-400 hover:text-stone-700 transition"
                title="Edit locations"
              >
                <Edit2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveLocations} className="space-y-2 pt-1">
              <div className="flex items-center justify-between pb-1 border-b border-stone-100">
                <span className="text-xs font-bold text-stone-800">Edit route endpoints</span>
                <button
                  type="button"
                  onClick={() => setIsEditingTrip(false)}
                  className="text-[11px] text-stone-400 hover:text-stone-600"
                >
                  Cancel
                </button>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider">
                  Starting Point
                </label>
                <input
                  type="text"
                  value={tempOrigin}
                  onChange={(e) => setTempOrigin(e.target.value)}
                  className="w-full mt-0.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-[#C85200]"
                  placeholder="e.g. Kandy City Centre"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider">
                  Destination
                </label>
                <input
                  type="text"
                  value={tempDest}
                  onChange={(e) => setTempDest(e.target.value)}
                  className="w-full mt-0.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-[#C85200]"
                  placeholder="e.g. Peradeniya Road"
                />
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="rounded-xl bg-[#C85200] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#B04700]"
                >
                  Save route
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Priority Chips / Cards Grid */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Priorities ({selectedPriorities.length} selected · choose any)
            </span>
            {selectedPriorities.length > 0 && (
              <span className="text-[10px] text-[#C85200] font-bold">
                Tap card to adjust
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {PRIORITY_OPTIONS.map((opt) => {
              const isSelected = selectedPriorities.includes(opt.id);

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onTogglePriority(opt.id)}
                  className={`relative flex flex-col items-start p-3.5 rounded-2xl text-left transition-all active:scale-[0.98] ${
                    isSelected
                      ? 'bg-[#FFF4EB] border-2 border-[#C85200] shadow-xs'
                      : 'bg-white border border-stone-200 hover:border-stone-300 shadow-2xs'
                  }`}
                >
                  {/* Selection indicator */}
                  {isSelected && (
                    <div className="absolute top-3 right-3 h-5 w-5 rounded-full bg-[#C85200] text-white flex items-center justify-center">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </div>
                  )}

                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center mb-2.5 ${
                      isSelected
                        ? 'bg-[#C85200] text-white'
                        : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {opt.icon}
                  </div>

                  <h3 className="text-xs font-extrabold text-stone-900 leading-tight">
                    {opt.title}
                  </h3>
                  <p className="text-[10px] text-stone-500 mt-0.5 leading-snug">
                    {opt.label}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Time Card */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 mb-2.5">
            <Clock className="h-4 w-4 text-[#C85200]" />
            <h3 className="text-xs font-extrabold text-stone-900">
              How much time do you have?
            </h3>
          </div>

          {/* Segmented control */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-stone-100 rounded-xl">
            {(['20 min', '45 min', 'No rush'] as const).map((timeOption) => {
              const isActive = timeLimit === timeOption;
              return (
                <button
                  key={timeOption}
                  type="button"
                  onClick={() => setTimeLimit(timeOption)}
                  className={`py-2 text-xs font-bold rounded-lg transition-all ${
                    isActive
                      ? 'bg-white text-[#C85200] shadow-xs font-black'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {timeOption}
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Budget Row */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-extrabold text-stone-900">Budget preference</h3>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Show options under Rs. 6,000
              </p>
            </div>

            {/* Toggle switch */}
            <button
              type="button"
              role="switch"
              aria-checked={underBudgetToggle}
              onClick={() => setUnderBudgetToggle(!underBudgetToggle)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                underBudgetToggle ? 'bg-[#C85200]' : 'bg-stone-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  underBudgetToggle ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Trust Note at Bottom */}
        <div className="rounded-xl bg-stone-100/70 border border-stone-200/60 p-3 text-center">
          <p className="text-[11px] text-stone-500 leading-relaxed">
            Recommendations balance your priorities with price, travel time, and shop conditions.
          </p>
        </div>
      </div>

      {/* Sticky Primary CTA */}
      <div className="fixed bottom-16 left-0 right-0 max-w-md mx-auto p-4 bg-gradient-to-t from-[#FAF9F5] via-[#FAF9F5] to-transparent z-20">
        <button
          onClick={() => {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
            document.documentElement.scrollTop = 0;
            document.body.scrollTop = 0;
            onFindBestOption();
          }}
          className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-4 text-sm font-black text-white shadow-lg shadow-orange-950/20 transition active:scale-[0.98] flex items-center justify-center gap-2"
        >
          <Sparkles className="h-4 w-4 text-amber-300" />
          <span>Find my best option</span>
          <ArrowRight className="h-4 w-4 text-white/90" />
        </button>
      </div>
    </div>
  );
}
