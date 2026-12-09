import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CreditCard,
  ExternalLink,
  Flag,
  Fuel,
  HelpCircle,
  Info,
  Leaf,
  Loader2,
  MapPin,
  MessageSquare,
  MoreVertical,
  Navigation,
  Percent,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  ThumbsUp,
  Users,
} from 'lucide-react';
import {
  CommunityUpdateReport,
  DiscoveredPlaceShop,
  GroceryItem,
  MerchantProduct,
  RouteMatrixEntryClient,
  ShopPriceRecord,
  StoreParkingInfo,
  SupplierProfile,
  TransportMode,
} from '../types';
import { CommunityGuidelinesModal } from './CommunityGuidelinesModal';
import { OpenStreetMapView, OsmMapMarker } from './OpenStreetMapView';
import {
  EvaluatedShoppingPlan,
  evaluateKandyShoppingPlans,
  formatRouteSourceLabel,
  formatStoreParking,
  formatSupplierTypeLabel,
  getStoreParkingInfo,
  KANDY_ZONE_COORDS,
} from '../utils/kandyRecommendations';
import { getProvenanceMeta } from '../utils/priceNormalization';
import {
  DEFAULT_SUSTAINABILITY_ASSUMPTIONS,
  formatCo2,
  SustainabilityAssumptions,
} from '../utils/sustainability';

interface RecommendationScreenProps {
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
  mapsStatus?: {
    isLoading: boolean;
    error: string | null;
    attribution?: string;
    provider?: string;
    fallbackReason?: string;
  };
  onRefreshLiveShops?: () => void;
  onOpenSupplierRegistration?: () => void;
  sustainabilityAssumptions: SustainabilityAssumptions;
  onUpdateSustainabilityAssumptions?: (next: SustainabilityAssumptions) => void;
  onBack: () => void;
  onStartRoute: (storeName?: string, plan?: EvaluatedShoppingPlan) => void;
  onSeeWhy: (plan?: EvaluatedShoppingPlan) => void;
  onOpenCommunityUpdate?: () => void;
  communityReports?: CommunityUpdateReport[];
  storeParkingOverrides?: Record<string, StoreParkingInfo>;
}

const DEFAULT_REPORTS: CommunityUpdateReport[] = [
  {
    id: 'rep-1',
    type: 'freshness',
    text: 'Fresh vegetables and tomatoes today',
    author: 'Verified shopper (Demo)',
    timeAgo: '12 min ago',
    helpfulCount: 8,
    isHelpfulVoted: false,
    storeName: 'Keells – Kandy City Centre',
    source: 'demo_baseline',
  },
  {
    id: 'rep-2',
    type: 'parking',
    text: 'Parking was easy before 5 PM',
    author: 'Verified shopper (Demo)',
    timeAgo: '18 min ago',
    helpfulCount: 5,
    isHelpfulVoted: false,
    storeName: 'Keells – Kandy City Centre',
    source: 'demo_baseline',
  },
  {
    id: 'rep-3',
    type: 'crowd',
    text: 'Checkout became busy around 6 PM',
    author: 'Verified shopper (Demo)',
    timeAgo: '27 min ago',
    helpfulCount: 4,
    isHelpfulVoted: false,
    storeName: 'Keells – Kandy City Centre',
    source: 'demo_baseline',
  },
];

export function RecommendationScreen({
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
  mapsStatus,
  onRefreshLiveShops,
  onOpenSupplierRegistration,
  sustainabilityAssumptions,
  onUpdateSustainabilityAssumptions,
  onBack,
  onStartRoute,
  onSeeWhy,
  onOpenCommunityUpdate,
  communityReports,
  storeParkingOverrides,
}: RecommendationScreenProps) {
  const alternativesRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);

  const [selectedPlanTab, setSelectedPlanTab] = useState<'bestValue' | 'cheapest' | 'convenient'>(
    'bestValue'
  );
  const [showItemBreakdown, setShowItemBreakdown] = useState(false);
  const [showOsmMap, setShowOsmMap] = useState(false);
  const [showAssumptionsEditor, setShowAssumptionsEditor] = useState(false);
  const [showParkingExplainer, setShowParkingExplainer] = useState(false);
  const [previewPredictionMode, setPreviewPredictionMode] = useState(false);
  const [showGuidelines, setShowGuidelines] = useState(false);
  const [reportedCommentId, setReportedCommentId] = useState<string | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [showAllReports, setShowAllReports] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [reports, setReports] = useState<CommunityUpdateReport[]>(() =>
    communityReports && communityReports.length > 0 ? communityReports : DEFAULT_REPORTS
  );

  useEffect(() => {
    if (communityReports && communityReports.length > 0) {
      setReports(communityReports);
    }
  }, [communityReports]);

  useEffect(() => {
    const scrollToTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      if (containerRef.current) containerRef.current.scrollTop = 0;
      topSentinelRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    };
    scrollToTop();
    const rafId = requestAnimationFrame(scrollToTop);
    return () => cancelAnimationFrame(rafId);
  }, []);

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

  const activePlan = engineResult.plans[selectedPlanTab];
  const recommendedStore = activePlan.primaryStore;

  const originCenter = KANDY_ZONE_COORDS[originLocation] || KANDY_ZONE_COORDS['Kandy City Centre'];
  const osmMapMarkers = useMemo<OsmMapMarker[]>(() => {
    const pins: OsmMapMarker[] = [
      {
        id: 'origin',
        label: `Start: ${originLocation}`,
        sublabel: 'Your selected Kandy starting area',
        location: originCenter,
        kind: 'origin',
      },
    ];
    for (const st of engineResult.mergedStores) {
      if (!st.location) continue;
      const isPrimary = st.id === activePlan.primaryStore.id;
      const isSecondary = activePlan.isMultiStop && st.id === activePlan.secondaryStore?.id;
      pins.push({
        id: st.id,
        label: st.shortName,
        sublabel: st.isRegisteredSupplier
          ? `${formatSupplierTypeLabel(st.supplierType)} · ${st.address}`
          : st.address,
        location: st.location,
        kind:
          isPrimary || isSecondary
            ? 'selected_stop'
            : st.liveSource === 'osm_live'
            ? 'osm_shop'
            : st.supplierType || 'kade',
        orderNumber: isPrimary ? 1 : isSecondary ? 2 : undefined,
      });
    }
    return pins;
  }, [engineResult.mergedStores, activePlan, originLocation, originCenter]);

  const baseParking = getStoreParkingInfo(recommendedStore.name, storeParkingOverrides);
  const effectiveParking: StoreParkingInfo = previewPredictionMode
    ? { ...baseParking, recentReport: undefined }
    : baseParking;
  const parkingDisplay = formatStoreParking(effectiveParking);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleHelpfulVote = (id: string) => {
    setReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              helpfulCount: r.isHelpfulVoted ? r.helpfulCount - 1 : r.helpfulCount + 1,
              isHelpfulVoted: !r.isHelpfulVoted,
            }
          : r
      )
    );
  };

  const handleReportComment = (id: string) => {
    setReportedCommentId(id);
    setActiveMenuId(null);
    showToast('Report received. Thank you for keeping our community accurate.');
  };

  const handleHideComment = (id: string) => {
    setReports((prev) => prev.filter((r) => r.id !== id));
    setActiveMenuId(null);
    showToast('Update hidden from your view.');
  };

  const parkingLevelBadgeClass = (level: string | null) => {
    if (level === 'Easy') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (level === 'Limited') return 'bg-amber-50 text-amber-800 border-amber-200';
    if (level === 'Difficult') return 'bg-rose-50 text-rose-800 border-rose-200';
    return 'bg-stone-100 text-stone-600 border-stone-200';
  };

  const formatPrioritySubtitle = () => {
    const priorityLabels: Record<string, string> = {
      card: 'card payment',
      promotions: 'discounts',
      time: 'save time',
      crowds: 'avoid crowds',
      parking: 'easy parking',
      money: 'save money',
      freshness: 'freshness',
      stops: 'fewer stops',
    };
    if (!selectedPriorities || selectedPriorities.length === 0) {
      return `From ${originLocation} · ${groceryList.length} items`;
    }
    return `From ${originLocation} · ${selectedPriorities
      .slice(0, 3)
      .map((id) => priorityLabels[id] || id)
      .join(' · ')}`;
  };

  const displayedReports = showAllReports ? reports : reports.slice(0, 3);

  const planTabs: Array<{
    key: 'bestValue' | 'cheapest' | 'convenient';
    label: string;
    sub: string;
  }> = [
    {
      key: 'bestValue',
      label: 'Best Value',
      sub: `Rs. ${engineResult.plans.bestValue.netBasketLkr.toLocaleString()}`,
    },
    {
      key: 'cheapest',
      label: 'Cheapest',
      sub: `Rs. ${engineResult.plans.cheapest.netBasketLkr.toLocaleString()}`,
    },
    {
      key: 'convenient',
      label: 'Convenient',
      sub: engineResult.plans.convenient.totalTripTimeLabel,
    },
  ];

  return (
    <div ref={containerRef} className="flex-1 flex flex-col bg-[#FAF9F5] overflow-y-auto pb-44 relative">
      <div ref={topSentinelRef} className="absolute top-0 left-0 w-0 h-0 pointer-events-none opacity-0" aria-hidden="true" />

      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-stone-900 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg border border-stone-700 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      <CommunityGuidelinesModal isOpen={showGuidelines} onClose={() => setShowGuidelines(false)} />

      {/* Header */}
      <div className="p-4 bg-white border-b border-stone-200/70 sticky top-0 z-10">
        <div className="flex items-center justify-between">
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
                Smart Shopping Plans
              </h1>
              <p className="text-[11px] text-stone-600 font-medium leading-snug">
                {formatPrioritySubtitle()}
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold bg-[#FFF4EB] text-[#C85200] border border-[#C85200]/20 px-2.5 py-1 rounded-lg">
            {groceryList.length} items
          </span>
        </div>

        {/* 3 Dynamic Plan Selector Tabs (Best Value / Cheapest / Convenient) */}
        <div className="grid grid-cols-3 gap-1.5 mt-3 p-1 bg-stone-100 rounded-2xl">
          {planTabs.map((tab) => {
            const isSelected = selectedPlanTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSelectedPlanTab(tab.key)}
                className={`py-2 px-2 rounded-xl text-center transition ${
                  isSelected
                    ? 'bg-white text-[#C85200] shadow-xs border border-[#C85200]/25'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <p className="text-[11px] font-black leading-tight">{tab.label}</p>
                <p className="text-[10px] font-semibold opacity-80 mt-0.5">{tab.sub}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 space-y-4 max-w-md mx-auto w-full">
        {/* Zero-Cost OpenStreetMap, Free Routing & Registered Suppliers Status Strip */}
        <div className="rounded-2xl bg-white border border-stone-200/90 px-3 py-2.5 shadow-2xs space-y-2 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              {mapsStatus?.isLoading ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-stone-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C85200]" />
                  Loading OpenStreetMap shops &amp; free road routes...
                </span>
              ) : (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-[#143B2A]">
                    {engineResult.osmRouteCount > 0
                      ? `${engineResult.osmRouteCount} free OSM routes`
                      : engineResult.verifiedRouteCount > 0
                      ? `${engineResult.verifiedRouteCount} verified road routes`
                      : 'Approximate distances (zero-cost)'}
                  </span>
                  {engineResult.registeredSuppliersCount > 0 && (
                    <>
                      <span className="text-stone-300">·</span>
                      <span className="font-bold text-teal-800">
                        {engineResult.registeredSuppliersCount} local supplier
                        {engineResult.registeredSuppliersCount > 1 ? 's' : ''}
                      </span>
                    </>
                  )}
                  {engineResult.livePlacesCount > 0 && (
                    <>
                      <span className="text-stone-300">·</span>
                      <span className="text-stone-600">{engineResult.livePlacesCount} OSM shops</span>
                    </>
                  )}
                </div>
              )}
              {mapsStatus?.fallbackReason && !mapsStatus.isLoading && (
                <p className="text-[10px] text-amber-800 mt-0.5 leading-snug">
                  {mapsStatus.fallbackReason}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowOsmMap(!showOsmMap)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                  showOsmMap
                    ? 'border-[#143B2A] bg-[#143B2A] text-white'
                    : 'border-stone-200 bg-[#FAF9F5] hover:bg-stone-100 text-stone-700'
                }`}
              >
                <MapPin className="h-3 w-3" />
                <span>{showOsmMap ? 'Hide Map' : 'Kandy Map'}</span>
              </button>
              {onRefreshLiveShops && (
                <button
                  type="button"
                  disabled={mapsStatus?.isLoading}
                  onClick={onRefreshLiveShops}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-[#FAF9F5] hover:bg-stone-100 disabled:opacity-50 px-2 py-1 text-[10px] font-bold text-stone-700"
                  title="Refresh OpenStreetMap shops & free routes"
                >
                  <RefreshCw className={`h-3 w-3 ${mapsStatus?.isLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              )}
            </div>
          </div>

          {showOsmMap && (
            <div className="pt-1 space-y-1.5">
              <OpenStreetMapView
                center={originCenter}
                zoom={13}
                markers={osmMapMarkers}
                heightClass="h-52"
                caption="★ Selected plan stop(s) · Green: Farmers · Teal: Home Gardeners · Orange: Kades · Blue: Supermarkets"
              />
              {onOpenSupplierRegistration && (
                <button
                  type="button"
                  onClick={onOpenSupplierRegistration}
                  className="w-full py-1.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[10px] font-extrabold text-[#065F46] hover:bg-[#D1FAE5] transition"
                >
                  + Register your supermarket, kade, farm, or home garden on this map
                </button>
              )}
            </div>
          )}
        </div>

        {/* 6-Tier Data Provenance & Route Source Strip */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                activePlan.routeSource === 'verified_map_route' ||
                activePlan.routeSource === 'osm_free_route'
                  ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                  : 'text-amber-900 bg-amber-50 border-amber-300'
              }`}
            >
              {formatRouteSourceLabel(activePlan.routeSource)}
            </span>
            {activePlan.verifiedLiveCount > 0 && (
              <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                Verified ({activePlan.verifiedLiveCount})
              </span>
            )}
            {activePlan.merchantReportedCount > 0 && (
              <span className="text-[10px] font-extrabold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
                Merchant ({activePlan.merchantReportedCount})
              </span>
            )}
            {activePlan.communityReportedCount > 0 && (
              <span className="text-[10px] font-extrabold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md">
                Receipt ({activePlan.communityReportedCount})
              </span>
            )}
            {activePlan.demoBaselineCount > 0 && (
              <span className="text-[10px] font-bold text-stone-700 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded-md">
                Demo ({activePlan.demoBaselineCount})
              </span>
            )}
            {activePlan.missingCount > 0 && (
              <span className="text-[10px] font-bold text-rose-900 bg-rose-50 border border-rose-300 px-2 py-0.5 rounded-md">
                Missing ({activePlan.missingCount})
              </span>
            )}
          </div>
          <span className="text-[10px] font-bold text-stone-400">
            Score {activePlan.compositeScore}/100
          </span>
        </div>

        {/* Hero Plan Card */}
        <div className="rounded-3xl border-2 border-[#C85200] bg-white p-5 shadow-md shadow-orange-950/10 relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C85200] px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-white shadow-xs">
              <Sparkles className="h-3 w-3 text-amber-200" />
              {activePlan.badgeText}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[10px] font-extrabold text-emerald-900">
              <span>🥬</span>
              <span>{recommendedStore.freshnessStatus}</span>
            </span>
          </div>

          {recommendedStore.hasPromotion && activePlan.promoDiscountLkr > 0 && recommendedStore.promotionDetails && (
            <div className="mb-3 p-3 rounded-2xl bg-gradient-to-r from-amber-500 via-[#C85200] to-orange-600 text-white shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-white text-[#C85200] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">
                  {recommendedStore.promotionDetails.tag}
                </span>
                <span className="text-xs font-black">
                  Saves Rs. {activePlan.promoDiscountLkr.toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] text-white/95 mt-1 leading-snug font-medium">
                {recommendedStore.promotionDetails.banner}
              </p>
            </div>
          )}

          {/* Payment & Filter Badges */}
          <div className="flex flex-wrap items-center gap-1.5 mb-3">
            {recommendedStore.acceptsCard ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/90 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                <CreditCard className="h-3 w-3 text-emerald-600" />
                Cards Accepted
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-[10px] font-bold text-stone-600">
                💵 Cash Only
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-[10px] font-bold text-stone-700">
              {activePlan.stopsCount} {activePlan.stopsCount > 1 ? 'stops' : 'stop'} ·{' '}
              {activePlan.oneWayDistanceKm.toFixed(1)} km{' '}
              {activePlan.routeSource === 'verified_map_route'
                ? 'road'
                : activePlan.routeSource === 'osm_free_route'
                ? 'OSM road'
                : 'approx.'}
            </span>
            {recommendedStore.openNow === true && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                Open now
              </span>
            )}
            {recommendedStore.openNow === false && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                Closed now
              </span>
            )}
            {activePlan.promoDiscountLkr > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                <Percent className="h-3 w-3 text-amber-600" />
                -Rs. {activePlan.promoDiscountLkr}
              </span>
            )}
          </div>

          {/* Store Header */}
          <div className="flex items-start gap-3 pb-3.5 border-b border-stone-100">
            <div className="h-11 w-11 rounded-2xl bg-[#FFF4EB] border border-[#C85200]/20 flex items-center justify-center text-[#C85200] shrink-0">
              <Store className="h-5 w-5 stroke-[2.2]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-stone-900 leading-tight">
                  {activePlan.displayStoreTitle}
                </h2>
                {recommendedStore.googleMapsUri && (
                  <a
                    href={recommendedStore.googleMapsUri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-[10px] font-bold text-[#C85200] hover:underline inline-flex items-center gap-0.5"
                    title="View on Google Maps"
                  >
                    <span>Map</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>
              <p className="text-[11px] text-stone-500 mt-0.5 flex items-center gap-1">
                <MapPin className="h-3 w-3 text-[#C85200] shrink-0" />
                <span>{activePlan.displayAddress}</span>
              </p>
            </div>
          </div>

          {/* Calculated Headline */}
          <div className="my-3">
            <p className="text-sm font-black text-stone-900 leading-snug">{activePlan.headline}</p>
            <p className="text-[11px] text-stone-500 mt-0.5">{activePlan.subheadline}</p>
          </div>

          {/* Three Key Calculated Metric Tiles */}
          <div className="grid grid-cols-3 gap-2 my-3">
            <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-2.5 text-center">
              <p className="text-[9px] font-bold text-stone-400 uppercase tracking-wider">
                Basket Total
              </p>
              <p className="text-sm font-black text-stone-900 mt-0.5">
                Rs. {activePlan.netBasketLkr.toLocaleString()}
              </p>
              <p className="text-[9px] text-stone-500">
                {activePlan.sustainability.estimatedFuelCostLkr > 0
                  ? `+Rs. ${activePlan.sustainability.estimatedFuelCostLkr} est. fuel`
                  : 'Rs. 0 est. fuel'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#FFF4EB] border border-[#C85200]/25 p-2.5 text-center">
              <p className="text-[9px] font-bold text-[#C85200] uppercase tracking-wider">
                Est. Trip Time
              </p>
              <p className="text-sm font-black text-[#C85200] mt-0.5">
                {activePlan.totalTripTimeLabel}
              </p>
              <p className="text-[9px] text-stone-600">{recommendedStore.crowdLevel}</p>
            </div>

            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-2.5 text-center">
              <p className="text-[9px] font-bold text-emerald-800 uppercase tracking-wider">
                Est. CO₂ Impact
              </p>
              <p className="text-sm font-black text-emerald-800 mt-0.5">
                {activePlan.sustainability.co2SavedGrams > 0
                  ? `-${formatCo2(activePlan.sustainability.co2SavedGrams)}`
                  : formatCo2(activePlan.sustainability.estimatedCo2Grams)}
              </p>
              <p className="text-[9px] text-emerald-700">vs baseline loop</p>
            </div>
          </div>

          {/* Missing / Incomplete Plan Honest Warning */}
          {(!activePlan.isCompleteBasket || activePlan.missingCount > 0) && (
            <div className="mb-3 rounded-2xl bg-rose-50 border border-rose-200 p-2.5 flex items-start gap-2 text-[11px] text-rose-950">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Incomplete Basket Plan — {activePlan.missingCount} item{activePlan.missingCount > 1 ? 's' : ''} unavailable or unpriced
                </p>
                <p className="text-[10px] text-rose-900 mt-0.5">
                  {activePlan.incompletePlanWarning ||
                    `${activePlan.missingItems.map((m) => m.name).join(', ')} excluded from total (prices are never invented).`}
                </p>
              </div>
            </div>
          )}

          {/* Expandable Calculated Line-Item Breakdown */}
          <div className="mb-3 rounded-2xl border border-stone-200/80 bg-[#FAF9F5] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowItemBreakdown(!showItemBreakdown)}
              className="w-full px-3 py-2.5 flex items-center justify-between text-xs font-bold text-stone-800 hover:bg-stone-100/60 transition"
            >
              <span>
                Calculated Item Breakdown ({activePlan.pricedItemsCount}/{activePlan.totalItemsCount} priced)
              </span>
              {showItemBreakdown ? (
                <ChevronUp className="h-4 w-4 text-stone-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-stone-500" />
              )}
            </button>

            {showItemBreakdown && (
              <div className="px-3 pb-3 space-y-1.5 border-t border-stone-200/70 pt-2">
                {activePlan.lineItems.map((li) => {
                  const prov = getProvenanceMeta(li.provenance);
                  return (
                    <div
                      key={li.groceryItem.id}
                      className="flex items-center justify-between gap-2 text-[11px] bg-white rounded-xl px-2.5 py-1.5 border border-stone-100"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-stone-800 truncate">
                          {li.groceryItem.icon} {li.groceryItem.name}
                        </p>
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-[10px] text-stone-500">
                          <span>
                            {li.groceryItem.quantity} × {li.groceryItem.unit} ({li.normalizedBaseQty} {li.priceUnit})
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.25 rounded border ${prov.badgeClass}`}
                          >
                            {prov.shortLabel}
                          </span>
                          {activePlan.isMultiStop && li.status === 'priced' && (
                            <span className="text-[9px] font-semibold text-[#143B2A] bg-emerald-50 px-1.5 py-0.25 rounded">
                              @ {li.storeName}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        {li.status === 'priced' && li.lineTotalLkr !== null ? (
                          <>
                            <p className="font-black text-stone-900">Rs. {li.lineTotalLkr.toLocaleString()}</p>
                            <p className="text-[9px] text-stone-400">
                              Rs. {li.unitPriceLkr}/{li.priceUnit}
                            </p>
                          </>
                        ) : (
                          <span className="text-[10px] font-bold text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                            {li.status === 'out_of_stock' ? 'Out of stock' : 'Not listed'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Parking Capacity + 3-Level Live / Predicted Status (Preserved) */}
          <div className="rounded-2xl bg-[#FAF9F5] border border-stone-200/80 p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <Car className="h-4 w-4 text-[#C85200] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-stone-900 leading-snug">
                    {parkingDisplay.capacityLine}{' '}
                    <span className="font-extrabold text-stone-800">{parkingDisplay.statusLine}</span>
                  </p>
                  {parkingDisplay.isPrediction && parkingDisplay.predictionMeta && (
                    <p className="text-[10px] font-semibold text-amber-800 mt-0.5">
                      {parkingDisplay.predictionMeta}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowParkingExplainer(!showParkingExplainer)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${parkingLevelBadgeClass(
                  parkingDisplay.activeLevel
                )}`}
              >
                {parkingDisplay.isPrediction && (
                  <span className="text-[9px] uppercase tracking-wide opacity-80">Pred ·</span>
                )}
                <span>{parkingDisplay.activeLevel || 'Unknown'}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              {(['Easy', 'Limited', 'Difficult'] as const).map((lvl) => {
                const isCurrent = parkingDisplay.activeLevel === lvl;
                const activeStyle =
                  lvl === 'Easy'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : lvl === 'Limited'
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-rose-600 text-white border-rose-600';
                return (
                  <div
                    key={lvl}
                    className={`text-center py-1 rounded-lg border text-[10px] font-bold transition ${
                      isCurrent ? activeStyle : 'bg-white text-stone-400 border-stone-200/80'
                    }`}
                  >
                    {lvl}
                  </div>
                );
              })}
            </div>

            {showParkingExplainer && (
              <div className="pt-2 mt-1 border-t border-stone-200/70 space-y-2 text-[11px] text-stone-600">
                <p className="leading-snug">
                  Parking is shown as total capacity plus three qualitative levels (Easy, Limited, Difficult) to avoid false precision.
                </p>
                {effectiveParking.prediction?.hasEnoughAccurateReports && (
                  <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-stone-200 px-2.5 py-1.5">
                    <span className="text-[10px] font-semibold text-stone-700">
                      {previewPredictionMode
                        ? 'Showing prediction fallback (no recent report)'
                        : 'Simulate no recent report (prediction mode)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewPredictionMode(!previewPredictionMode)}
                      className="text-[10px] font-extrabold text-[#C85200] hover:underline shrink-0"
                    >
                      {previewPredictionMode ? 'Show live report' : 'Preview prediction'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* See Why + Primary CTA */}
          <div className="mt-3.5 space-y-2">
            <button
              onClick={() => onSeeWhy(activePlan)}
              className="text-xs font-bold text-[#C85200] hover:underline flex items-center gap-1"
            >
              <span>See calculated breakdown for {recommendedStore.shortName}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => onStartRoute(recommendedStore.name, activePlan)}
              className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-3.5 text-sm font-black text-white shadow-md shadow-orange-950/20 transition active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Navigation className="h-4 w-4 fill-white" />
              <span>Start route to {recommendedStore.shortName}</span>
            </button>
          </div>
        </div>

        {/* SUSTAINABILITY IMPACT CARD (Estimated, Configurable Assumptions) */}
        <div className="rounded-3xl border border-emerald-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                <Leaf className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-black text-stone-900">
                  Sustainability Impact{' '}
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded ml-1">
                    Estimated
                  </span>
                </h3>
                <p className="text-[10px] text-stone-500">
                  Compared vs {activePlan.sustainability.baselineDistanceKm} km unoptimized Kandy loop
                </p>
              </div>
            </div>
            {onUpdateSustainabilityAssumptions && (
              <button
                type="button"
                onClick={() => setShowAssumptionsEditor(!showAssumptionsEditor)}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-1 rounded-lg"
              >
                <SlidersHorizontal className="h-3 w-3" />
                Assumptions
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[#FAF9F5] border border-stone-200/80 p-2">
              <p className="text-[9px] font-bold text-stone-400 uppercase">Est. Distance</p>
              <p className="text-xs font-black text-stone-900 mt-0.5">
                {activePlan.sustainability.roundTripDistanceKm} km
              </p>
              <p className="text-[9px] font-bold text-emerald-700">
                {activePlan.sustainability.distanceDeltaKm >= 0
                  ? `${activePlan.sustainability.distanceDeltaKm} km less`
                  : `+${Math.abs(activePlan.sustainability.distanceDeltaKm)} km`}
              </p>
            </div>
            <div className="rounded-xl bg-[#FAF9F5] border border-stone-200/80 p-2">
              <p className="text-[9px] font-bold text-stone-400 uppercase">Est. Fuel</p>
              <p className="text-xs font-black text-stone-900 mt-0.5 flex items-center justify-center gap-1">
                <Fuel className="h-3 w-3 text-[#C85200]" />
                {activePlan.sustainability.estimatedFuelLitres.toFixed(2)} L
              </p>
              <p className="text-[9px] font-bold text-emerald-700">
                Saves Rs. {activePlan.sustainability.fuelCostSavedLkr}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-2">
              <p className="text-[9px] font-bold text-emerald-800 uppercase">Est. CO₂ Saved</p>
              <p className="text-xs font-black text-emerald-900 mt-0.5">
                {formatCo2(activePlan.sustainability.co2SavedGrams)}
              </p>
              <p className="text-[9px] text-emerald-700">
                Trip: {formatCo2(activePlan.sustainability.estimatedCo2Grams)}
              </p>
            </div>
          </div>

          <p className="text-[10px] text-stone-500 leading-relaxed">
            {activePlan.sustainability.methodologyNote}
          </p>

          {showAssumptionsEditor && onUpdateSustainabilityAssumptions && (
            <div className="pt-2.5 border-t border-stone-100 space-y-2 text-[11px]">
              <p className="font-bold text-stone-800">Configure Local Sri Lanka Assumptions</p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-stone-500 mb-0.5">Petrol (Rs./L)</label>
                  <input
                    type="number"
                    min={100}
                    max={1000}
                    value={sustainabilityAssumptions.petrolPricePerLitreLkr}
                    onChange={(e) =>
                      onUpdateSustainabilityAssumptions({
                        ...sustainabilityAssumptions,
                        petrolPricePerLitreLkr: Math.max(100, Number(e.target.value) || 370),
                      })
                    }
                    className="w-full rounded-lg border border-stone-300 px-2 py-1 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-stone-500 mb-0.5">Car (km/L)</label>
                  <input
                    type="number"
                    min={4}
                    max={40}
                    value={sustainabilityAssumptions.fuelEconomyKmPerLitre.car ?? 12}
                    onChange={(e) =>
                      onUpdateSustainabilityAssumptions({
                        ...sustainabilityAssumptions,
                        fuelEconomyKmPerLitre: {
                          ...sustainabilityAssumptions.fuelEconomyKmPerLitre,
                          car: Math.max(4, Number(e.target.value) || 12),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-stone-300 px-2 py-1 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-stone-500 mb-0.5">Tuk (km/L)</label>
                  <input
                    type="number"
                    min={10}
                    max={60}
                    value={sustainabilityAssumptions.fuelEconomyKmPerLitre.tuktuk ?? 28}
                    onChange={(e) =>
                      onUpdateSustainabilityAssumptions({
                        ...sustainabilityAssumptions,
                        fuelEconomyKmPerLitre: {
                          ...sustainabilityAssumptions.fuelEconomyKmPerLitre,
                          tuktuk: Math.max(10, Number(e.target.value) || 28),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-stone-300 px-2 py-1 text-xs font-bold"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSustainabilityAssumptions(DEFAULT_SUSTAINABILITY_ASSUMPTIONS)}
                className="text-[10px] font-bold text-[#C85200] hover:underline"
              >
                Reset to Kandy defaults (Rs. 370/L, 2.31 kg CO₂/L)
              </button>
            </div>
          )}
        </div>

        {/* ALL KANDY PLAN ALTERNATIVES */}
        <div ref={alternativesRef} className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black uppercase tracking-wider text-stone-400">
              Compare All Kandy Stores ({engineResult.allStoreEvaluations.length})
            </h3>
            {engineResult.cardFilterApplied && engineResult.disqualifiedNonCardCount > 0 && (
              <span className="text-[10px] font-bold text-emerald-700">
                {engineResult.disqualifiedNonCardCount} cash-only filtered out
              </span>
            )}
          </div>

          {engineResult.allStoreEvaluations.map((plan) => {
            const isActive = plan.primaryStore.id === activePlan.primaryStore.id;
            return (
              <div
                key={plan.primaryStore.id}
                className={`rounded-2xl p-3.5 transition ${
                  isActive
                    ? 'border-2 border-[#C85200] bg-[#FFF4EB] shadow-xs'
                    : 'border border-stone-200 bg-white shadow-2xs hover:border-stone-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className={`text-xs font-black ${isActive ? 'text-[#C85200]' : 'text-stone-900'}`}>
                        {plan.primaryStore.shortName}
                      </h4>
                      {plan.primaryStore.isRegisteredSupplier && (
                        <span className="rounded-full px-2 py-0.5 text-[9px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                          {formatSupplierTypeLabel(plan.primaryStore.supplierType)}
                        </span>
                      )}
                      {plan.primaryStore.isLivePlace && !plan.primaryStore.isRegisteredSupplier && (
                        <span className="rounded-full px-2 py-0.5 text-[9px] font-bold bg-violet-50 text-violet-800 border border-violet-200">
                          {plan.primaryStore.liveSource === 'google_places_live'
                            ? 'Google Places'
                            : 'OpenStreetMap'}
                        </span>
                      )}
                      <span className="rounded-full px-2 py-0.5 text-[9px] font-extrabold bg-stone-100 text-stone-700 border border-stone-200">
                        Score {plan.compositeScore}/100
                      </span>
                      {!plan.isCompleteBasket && (
                        <span className="rounded-full px-2 py-0.5 text-[9px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                          Incomplete ({plan.missingCount} missing)
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-black text-stone-900 mt-1">
                      {plan.pricedItemsCount > 0 ? `Rs. ${plan.netBasketLkr.toLocaleString()}` : 'No reported prices'} ·{' '}
                      {plan.totalTripTimeLabel} · {plan.oneWayDistanceKm.toFixed(1)} km{' '}
                      {plan.routeSource === 'verified_map_route'
                        ? '(road)'
                        : plan.routeSource === 'osm_free_route'
                        ? '(OSM road)'
                        : '(approx.)'}
                    </p>
                    <p className="text-[10px] text-stone-500 mt-0.5">
                      {plan.pricedItemsCount}/{plan.totalItemsCount} items priced · Est.{' '}
                      {formatCo2(plan.sustainability.estimatedCo2Grams)} ·{' '}
                      {plan.primaryStore.acceptsCard ? 'Cards OK' : 'Cash only'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartRoute(plan.primaryStore.name, plan)}
                    className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl transition shrink-0 ${
                      isActive
                        ? 'bg-[#C85200] text-white'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    Route
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* COMMUNITY UPDATES CARD */}
        <div className="rounded-3xl border border-stone-200/90 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-stone-100">
            <div>
              <h3 className="text-sm font-black text-stone-900 flex items-center gap-1.5">
                <MessageSquare className="h-4 w-4 text-[#C85200]" />
                <span>Community updates</span>
              </h3>
              <p className="text-[11px] text-stone-500">
                Shopper reports ({reports.length} available)
              </p>
            </div>
            <button
              onClick={() => setShowAllReports(!showAllReports)}
              className="text-xs font-bold text-[#C85200] hover:underline"
            >
              {showAllReports ? 'Show fewer' : 'See all'}
            </button>
          </div>

          <div className="flex items-center justify-between bg-stone-50 border border-stone-200/70 rounded-xl px-3 py-1.5">
            <p className="text-[10px] text-stone-500 leading-tight">
              “Keep updates recent, respectful, and relevant.”
            </p>
            <button
              onClick={() => setShowGuidelines(true)}
              className="text-[10px] font-bold text-[#C85200] hover:underline shrink-0 ml-2"
            >
              Guidelines
            </button>
          </div>

          <div className="space-y-2.5">
            {displayedReports.map((item) => {
              const isMenuOpen = activeMenuId === item.id;
              const isReported = reportedCommentId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-stone-200/80 bg-[#FAF9F5] p-3 relative"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="h-7 w-7 rounded-xl bg-white border border-stone-200 flex items-center justify-center shrink-0 text-[#C85200] mt-0.5">
                        {item.type === 'freshness' && <Leaf className="h-3.5 w-3.5 text-emerald-600" />}
                        {item.type === 'parking' && <Car className="h-3.5 w-3.5 text-[#C85200]" />}
                        {item.type === 'crowd' && <Users className="h-3.5 w-3.5 text-blue-600" />}
                        {(item.type === 'general' || item.type === 'stock') && (
                          <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-stone-900 leading-snug">{item.text}</p>
                        <p className="text-[10px] text-stone-500 mt-0.5">
                          {item.author} · {item.timeAgo} ·{' '}
                          <span className="font-semibold">
                            {item.source === 'community_verified' ? 'Cloud Saved' : 'Demo Sample'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveMenuId(isMenuOpen ? null : item.id)}
                        className="h-6 w-6 rounded-full hover:bg-stone-200 flex items-center justify-center text-stone-400 hover:text-stone-700"
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                      {isMenuOpen && (
                        <div className="absolute right-0 top-7 w-40 bg-white rounded-2xl shadow-xl border border-stone-200 py-1.5 z-30 text-xs">
                          <button
                            onClick={() => handleReportComment(item.id)}
                            className="w-full px-3 py-1.5 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-medium"
                          >
                            <Flag className="h-3 w-3" />
                            <span>Report update</span>
                          </button>
                          <button
                            onClick={() => {
                              setActiveMenuId(null);
                              setShowGuidelines(true);
                            }}
                            className="w-full px-3 py-1.5 text-left text-stone-700 hover:bg-stone-50 flex items-center gap-2 font-medium"
                          >
                            <Info className="h-3 w-3" />
                            <span>Guidelines</span>
                          </button>
                          <button
                            onClick={() => handleHideComment(item.id)}
                            className="w-full px-3 py-1.5 text-left text-stone-700 hover:bg-stone-50 flex items-center gap-2 font-medium"
                          >
                            <span>Hide update</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 pt-2 border-t border-stone-200/60 flex items-center justify-between text-[11px]">
                    <button
                      type="button"
                      onClick={() => handleHelpfulVote(item.id)}
                      className={`flex items-center gap-1.5 font-bold px-2 py-0.5 rounded-lg ${
                        item.isHelpfulVoted
                          ? 'text-[#C85200] bg-[#FFF4EB]'
                          : 'text-stone-600 hover:text-[#C85200]'
                      }`}
                    >
                      <ThumbsUp className={`h-3.5 w-3.5 ${item.isHelpfulVoted ? 'fill-[#C85200]' : ''}`} />
                      <span>Helpful {item.helpfulCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportComment(item.id)}
                      className="text-stone-400 hover:text-rose-600 font-medium text-[10px]"
                    >
                      {isReported ? 'Reported' : 'Report'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {onOpenCommunityUpdate && (
            <button
              type="button"
              onClick={onOpenCommunityUpdate}
              className="w-full py-2.5 rounded-2xl bg-[#FFF4EB] border border-[#C85200]/30 hover:bg-[#FCE8D8] text-[#C85200] text-xs font-extrabold flex items-center justify-center gap-2 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Share a live store update after visiting</span>
            </button>
          )}
        </div>

        {/* Responsible AI & Data Transparency Footer */}
        <div className="rounded-2xl bg-white border border-stone-200/80 p-3.5 shadow-2xs flex items-center justify-between">
          <div className="flex items-start gap-2.5 pr-2">
            <HelpCircle className="h-4 w-4 text-[#C85200] shrink-0 mt-0.5" />
            <p className="text-[11px] text-stone-500 leading-relaxed">
              Scores combine calculated basket totals, fuel estimates, availability, distance, parking &amp; crowds. Demo baseline rates and estimates are clearly labelled.
            </p>
          </div>
          <button
            onClick={() => onSeeWhy(activePlan)}
            className="shrink-0 flex items-center gap-1 text-xs font-bold text-[#C85200] hover:underline bg-[#FFF4EB] px-2.5 py-1.5 rounded-xl border border-[#C85200]/20"
          >
            <span>See why</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-16 left-0 right-0 max-w-md mx-auto p-4 bg-gradient-to-t from-[#FAF9F5] via-[#FAF9F5] to-transparent z-20">
        <div className="flex gap-2">
          <button
            onClick={() => onSeeWhy(activePlan)}
            className="w-1/3 rounded-2xl bg-white border border-stone-300 hover:bg-stone-50 py-3.5 text-xs font-bold text-stone-700 shadow-xs transition"
          >
            Why this?
          </button>
          <button
            onClick={() => onStartRoute(recommendedStore.name, activePlan)}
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
