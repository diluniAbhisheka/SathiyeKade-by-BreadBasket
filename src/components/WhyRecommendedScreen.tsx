import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Leaf,
  Navigation,
  Percent,
  Route,
  Sparkles,
  Store,
  Tag,
  Users,
} from 'lucide-react';
import {
  DiscoveredPlaceShop,
  GroceryItem,
  MerchantProduct,
  RouteMatrixEntryClient,
  ShopPriceRecord,
  StoreParkingInfo,
  SupplierProfile,
  TransportMode,
} from '../types';
import {
  EvaluatedShoppingPlan,
  evaluateKandyShoppingPlans,
  formatRouteSourceLabel,
} from '../utils/kandyRecommendations';
import {
  formatCo2,
  SustainabilityAssumptions,
} from '../utils/sustainability';

interface WhyRecommendedScreenProps {
  selectedPriorities: string[];
  groceryList: GroceryItem[];
  originLocation: string;
  transportMode: TransportMode;
  timeLimit: '20 min' | '45 min' | 'No rush';
  underBudgetToggle: boolean;
  merchantProducts: MerchantProduct[];
  shopPrices?: ShopPriceRecord[];
  discoveredShops?: DiscoveredPlaceShop[];
  registeredSuppliers?: SupplierProfile[];
  routeMatrix?: Record<string, RouteMatrixEntryClient>;
  sustainabilityAssumptions: SustainabilityAssumptions;
  selectedPlan?: EvaluatedShoppingPlan | null;
  onBack: () => void;
  onChangePriorities: () => void;
  onStartRoute: (storeName?: string, plan?: EvaluatedShoppingPlan) => void;
  storeParkingOverrides?: Record<string, StoreParkingInfo>;
}

export function WhyRecommendedScreen({
  selectedPriorities,
  groceryList,
  originLocation,
  transportMode,
  timeLimit,
  underBudgetToggle,
  merchantProducts,
  shopPrices = [],
  discoveredShops = [],
  registeredSuppliers = [],
  routeMatrix,
  sustainabilityAssumptions,
  selectedPlan,
  onBack,
  onChangePriorities,
  onStartRoute,
  storeParkingOverrides,
}: WhyRecommendedScreenProps) {
  const [isAltExpanded, setIsAltExpanded] = useState(false);

  const engineResult = useMemo(
    () =>
      evaluateKandyShoppingPlans({
        groceryList,
        selectedPriorities,
        originLocation,
        transportMode,
        timeLimit,
        underBudgetToggle,
        merchantProducts,
        shopPrices,
        discoveredShops,
        registeredSuppliers,
        routeMatrix,
        storeParkingOverrides,
        sustainabilityAssumptions,
      }),
    [
      groceryList,
      selectedPriorities,
      originLocation,
      transportMode,
      timeLimit,
      underBudgetToggle,
      merchantProducts,
      shopPrices,
      discoveredShops,
      registeredSuppliers,
      routeMatrix,
      storeParkingOverrides,
      sustainabilityAssumptions,
    ]
  );

  const plan = selectedPlan || engineResult.recommendedPlan;
  const recommendedStore = plan.primaryStore;

  const alternativePlan =
    engineResult.allStoreEvaluations.find((e) => e.primaryStore.id !== recommendedStore.id) ||
    engineResult.plans.cheapest;

  const priorityInfoMap: Record<string, { label: string; icon: React.ReactNode }> = {
    card: { label: 'Card payment', icon: <CreditCard className="h-3.5 w-3.5" /> },
    promotions: { label: 'Discounts & Deals', icon: <Percent className="h-3.5 w-3.5" /> },
    time: { label: 'Save time', icon: <Clock className="h-3.5 w-3.5" /> },
    crowds: { label: 'Avoid crowds', icon: <Users className="h-3.5 w-3.5" /> },
    parking: { label: 'Easy parking', icon: <Car className="h-3.5 w-3.5" /> },
    money: { label: 'Save money', icon: <Tag className="h-3.5 w-3.5" /> },
    freshness: { label: 'Fresh items', icon: <Sparkles className="h-3.5 w-3.5" /> },
    stops: { label: 'Fewer stops', icon: <Route className="h-3.5 w-3.5" /> },
  };

  const activePriorities =
    selectedPriorities.length > 0 ? selectedPriorities : ['time', 'money', 'parking'];

  const factorIcon = (id: string) => {
    switch (id) {
      case 'price':
        return <Tag className="h-4 w-4 text-[#C85200]" />;
      case 'availability':
        return <Store className="h-4 w-4 text-[#C85200]" />;
      case 'time':
        return <Clock className="h-4 w-4 text-[#C85200]" />;
      case 'parking':
        return <Car className="h-4 w-4 text-[#C85200]" />;
      case 'payment':
        return <CreditCard className="h-4 w-4 text-[#C85200]" />;
      case 'sustainability':
        return <Leaf className="h-4 w-4 text-emerald-700" />;
      default:
        return <Sparkles className="h-4 w-4 text-[#C85200]" />;
    }
  };

  const dataTagBadgeClass = (tag: string) => {
    if (tag === 'Verified') return 'bg-emerald-100 text-emerald-900';
    if (tag === 'Merchant-Reported') return 'bg-teal-100 text-teal-900';
    if (tag === 'Community-Reported') return 'bg-sky-100 text-sky-900';
    if (tag === 'Missing') return 'bg-rose-100 text-rose-900';
    if (tag === 'Prediction') return 'bg-amber-100 text-amber-900';
    if (tag === 'Estimated') return 'bg-blue-100 text-blue-900';
    return 'bg-stone-100 text-stone-700';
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
              Why {plan.isMultiStop ? plan.displayStoreTitle : recommendedStore.shortName}?
            </h1>
            <p className="text-[11px] text-stone-500 font-medium leading-snug">
              Score {plan.compositeScore}/100 · {plan.stopsCount} stop{plan.stopsCount > 1 ? 's' : ''} ·{' '}
              {formatRouteSourceLabel(plan.routeSource)}
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4 max-w-md mx-auto w-full">
        {/* Selected Priorities */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-400">
              Active Priorities ({activePriorities.length})
            </h3>
            <button
              onClick={onChangePriorities}
              className="text-[11px] font-bold text-[#C85200] hover:underline"
            >
              Edit
            </button>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {activePriorities.map((pid) => {
              const info = priorityInfoMap[pid] || {
                label: pid,
                icon: <Check className="h-3 w-3" />,
              };
              return (
                <div
                  key={pid}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4EB] border border-[#C85200]/30 px-3 py-1.5 text-xs font-bold text-[#C85200]"
                >
                  {info.icon}
                  <span>{info.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Calculated Multi-Factor Breakdown */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-stone-100">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-400">
              Calculated Decision Factors
            </h3>
            <span className="text-[10px] text-stone-400 font-semibold">
              {plan.factors.length} Factors
            </span>
          </div>

          <div className="space-y-3.5">
            {plan.factors.map((factor, index) => (
              <div
                key={factor.id}
                className={`flex items-start gap-3 text-xs ${
                  index !== plan.factors.length - 1 ? 'pb-3.5 border-b border-stone-100/80' : ''
                }`}
              >
                <div className="h-8 w-8 rounded-xl bg-[#FFF4EB] border border-[#C85200]/20 flex items-center justify-center shrink-0 mt-0.5">
                  {factorIcon(factor.id)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-extrabold text-stone-900 text-xs">{factor.name}</h4>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${dataTagBadgeClass(
                          factor.dataTag
                        )}`}
                      >
                        {factor.dataTag}
                      </span>
                    </div>
                    <span
                      className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md border ${factor.evalBadgeColor}`}
                    >
                      {factor.evaluation}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-1 leading-relaxed">
                    {factor.explanation}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Data Source Legend (Responsible AI Transparency) */}
        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 text-[11px] text-stone-600 space-y-1.5">
          <p className="text-[10px] font-black uppercase tracking-wider text-stone-400">
            6-Tier Data Provenance Legend
          </p>
          <p className="leading-relaxed">
            <strong className="text-emerald-800">Verified:</strong> Verified prices or road-routed distances (OSM/OSRM or optional Google Routes).{' '}
            <strong className="text-teal-800">Merchant-Reported:</strong> Supplier/farmer/kade-submitted prices &amp; CSV.{' '}
            <strong className="text-sky-800">Community-Reported:</strong> Shopper-confirmed receipts.{' '}
            <strong className="text-blue-800">Estimated:</strong> Calculated fuel, CO₂, or clearly labelled approximate distances.{' '}
            <strong className="text-stone-800">Demo Data:</strong> Pre-loaded Kandy baselines.{' '}
            <strong className="text-rose-800">Missing:</strong> Unavailable — never fabricated.
          </p>
        </div>

        {/* Alternative Store Comparison */}
        {alternativePlan && (
          <div className="rounded-2xl border border-stone-200/90 bg-white shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setIsAltExpanded(!isAltExpanded)}
              className="w-full p-4 flex items-center justify-between text-left hover:bg-stone-50/70 transition"
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Runner-Up Comparison
                </p>
                <h4 className="text-xs font-bold text-stone-800 mt-0.5">
                  Compare with {alternativePlan.primaryStore.shortName}
                </h4>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Rs. {alternativePlan.netBasketLkr.toLocaleString()} · {alternativePlan.totalTripTimeLabel} ·{' '}
                  Est. {formatCo2(alternativePlan.sustainability.estimatedCo2Grams)}
                </p>
              </div>
              <div className="h-7 w-7 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 shrink-0 ml-2">
                {isAltExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </div>
            </button>

            {isAltExpanded && (
              <div className="p-4 pt-0 border-t border-stone-100 bg-[#FAF9F5]/70 space-y-2.5 text-xs">
                <div className="pt-3 rounded-xl bg-white border border-stone-200/80 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-stone-900">{alternativePlan.primaryStore.name}</span>
                    <span className="text-[10px] font-bold bg-stone-100 text-stone-700 px-2 py-0.5 rounded">
                      Score {alternativePlan.compositeScore}/100
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600">
                    Basket: Rs. {alternativePlan.netBasketLkr.toLocaleString()} (+Rs.{' '}
                    {alternativePlan.sustainability.estimatedFuelCostLkr} est. fuel) ·{' '}
                    {alternativePlan.pricedItemsCount}/{alternativePlan.totalItemsCount} items priced
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Difference vs {recommendedStore.shortName}:{' '}
                    {alternativePlan.effectiveTotalWithFuelLkr - plan.effectiveTotalWithFuelLkr >= 0
                      ? `Rs. ${(
                          alternativePlan.effectiveTotalWithFuelLkr - plan.effectiveTotalWithFuelLkr
                        ).toLocaleString()} higher effective cost`
                      : `Rs. ${(
                          plan.effectiveTotalWithFuelLkr - alternativePlan.effectiveTotalWithFuelLkr
                        ).toLocaleString()} lower effective cost`}
                    ,{' '}
                    {alternativePlan.totalTripMinutes - plan.totalTripMinutes >= 0
                      ? `+${alternativePlan.totalTripMinutes - plan.totalTripMinutes} min longer`
                      : `${Math.abs(alternativePlan.totalTripMinutes - plan.totalTripMinutes)} min faster`}
                    .
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Calculated Verdict */}
        <div className="rounded-2xl border border-[#C85200]/25 bg-[#FFF4EB] p-4 shadow-xs">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-base">⚖️</span>
            <h3 className="text-xs font-black text-[#C85200] uppercase tracking-wider">
              Calculated Verdict
            </h3>
          </div>
          <p className="text-xs text-stone-800 leading-relaxed font-semibold">
            {plan.whyReasons[0]?.description}
          </p>
        </div>
      </div>

      {/* Sticky Bottom Actions */}
      <div className="fixed bottom-16 left-0 right-0 max-w-md mx-auto p-4 bg-gradient-to-t from-[#FAF9F5] via-[#FAF9F5] to-transparent z-20">
        <div className="flex gap-2">
          <button
            onClick={onChangePriorities}
            className="w-1/3 rounded-2xl bg-white border border-stone-300 hover:bg-stone-50 py-3.5 text-xs font-bold text-stone-700 shadow-xs transition active:scale-[0.98]"
          >
            Priorities
          </button>
          <button
            onClick={() => onStartRoute(recommendedStore.name, plan)}
            className="flex-1 rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-3.5 text-sm font-black text-white shadow-lg shadow-orange-950/20 transition active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <Navigation className="h-4 w-4 fill-white" />
            <span>Start route</span>
            <ArrowRight className="h-4 w-4 text-white/90" />
          </button>
        </div>
      </div>
    </div>
  );
}
