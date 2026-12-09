import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  ExternalLink,
  Leaf,
  Loader2,
  MapPin,
  Navigation,
  Route as RouteIcon,
  X,
} from 'lucide-react';
import {
  ComputedRouteClient,
  LatLngPoint,
  RouteSourceType,
  StoreParkingInfo,
  TransportMode,
} from '../types';
import {
  EvaluatedShoppingPlan,
  formatRouteSourceLabel,
  formatStoreParking,
  getStoreParkingInfo,
  KANDY_ZONE_COORDS,
} from '../utils/kandyRecommendations';
import { formatCo2 } from '../utils/sustainability';
import { fetchComputedMultiStopRoute } from '../services/mapsClient';
import { OpenStreetMapView, OsmMapMarker } from './OpenStreetMapView';

interface RouteNavigationModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeName?: string;
  originLocation?: string;
  destinationLocation?: string;
  transportMode?: TransportMode;
  plan?: EvaluatedShoppingPlan | null;
  onMarkArrived?: () => void;
  storeParkingOverrides?: Record<string, StoreParkingInfo>;
}

export function RouteNavigationModal({
  isOpen,
  onClose,
  storeName = 'Keells – Kandy City Centre',
  originLocation = 'Kandy City Centre',
  destinationLocation = 'Peradeniya Road',
  transportMode = 'car',
  plan,
  onMarkArrived,
  storeParkingOverrides,
}: RouteNavigationModalProps) {
  const [liveRoute, setLiveRoute] = useState<ComputedRouteClient | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const originPoint = useMemo<LatLngPoint>(
    () => KANDY_ZONE_COORDS[originLocation] || KANDY_ZONE_COORDS['Kandy City Centre'],
    [originLocation]
  );

  const stops = useMemo<LatLngPoint[]>(() => {
    if (!plan) return [];
    const list: LatLngPoint[] = [];
    if (plan.primaryStore.location) list.push(plan.primaryStore.location);
    if (plan.isMultiStop && plan.secondaryStore?.location) {
      list.push(plan.secondaryStore.location);
    }
    return list;
  }, [plan]);

  const routeRequestKey = useMemo(
    () =>
      `${originLocation}|${transportMode}|${stops
        .map((s) => `${s.lat.toFixed(4)},${s.lng.toFixed(4)}`)
        .join('->')}`,
    [originLocation, transportMode, stops]
  );

  useEffect(() => {
    if (!isOpen || stops.length === 0) {
      return;
    }
    let cancelled = false;
    setIsLoadingRoute(true);
    setRouteError(null);

    fetchComputedMultiStopRoute({
      originLocation,
      stops,
      returnToOrigin: true,
      transportMode,
      optimizeWaypointOrder: stops.length > 1,
    })
      .then((res) => {
        if (!cancelled) {
          setLiveRoute(res);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLiveRoute(null);
          setRouteError(
            err instanceof Error
              ? err.message
              : 'Live road directions unavailable; showing clearly labelled approximate route.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingRoute(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, routeRequestKey, originLocation, transportMode, stops]);

  const mapMarkers = useMemo<OsmMapMarker[]>(() => {
    const list: OsmMapMarker[] = [
      {
        id: 'origin',
        label: `Start: ${originLocation}`,
        sublabel: 'Starting point',
        location: originPoint,
        kind: 'origin',
      },
    ];
    if (plan?.primaryStore.location) {
      list.push({
        id: plan.primaryStore.id,
        label: `Stop 1: ${plan.primaryStore.shortName}`,
        sublabel: plan.primaryStore.address,
        location: plan.primaryStore.location,
        kind: 'selected_stop',
        orderNumber: 1,
      });
    }
    if (plan?.isMultiStop && plan.secondaryStore?.location) {
      list.push({
        id: plan.secondaryStore.id,
        label: `Stop 2: ${plan.secondaryStore.shortName}`,
        sublabel: plan.secondaryStore.address,
        location: plan.secondaryStore.location,
        kind: 'selected_stop',
        orderNumber: 2,
      });
    }
    return list;
  }, [originLocation, originPoint, plan]);

  if (!isOpen) return null;

  const storeParking = getStoreParkingInfo(storeName, storeParkingOverrides);
  const parkingDisplay = formatStoreParking(storeParking);

  const effectiveRouteSource: RouteSourceType =
    liveRoute?.routeSource || plan?.routeSource || 'approximate_estimate';
  const isRoadRouted =
    effectiveRouteSource === 'osm_free_route' || effectiveRouteSource === 'verified_map_route';
  const routeBadgeLabel = formatRouteSourceLabel(effectiveRouteSource);

  const roundTripKm = liveRoute
    ? Number((liveRoute.totalDistanceMeters / 1000).toFixed(1))
    : plan
    ? plan.sustainability.roundTripDistanceKm
    : 2.2;

  const roadMinutes = liveRoute
    ? Math.max(1, Math.round(liveRoute.totalDurationSeconds / 60))
    : plan
    ? plan.travelMinutes
    : 12;

  const timeLabel = liveRoute
    ? `${roadMinutes} min ${isRoadRouted ? 'road' : 'approx.'}`
    : plan
    ? plan.totalTripTimeLabel
    : 'Approx. 24 min';

  const distanceLabel = liveRoute
    ? `${roundTripKm.toFixed(1)} km loop`
    : plan
    ? `${plan.oneWayDistanceKm.toFixed(1)} km`
    : '1.1 km';

  const pricedSummary = plan
    ? `${plan.pricedItemsCount} of ${plan.totalItemsCount} items priced (Rs. ${plan.netBasketLkr.toLocaleString()})`
    : 'Check live item availability upon arrival.';

  const osmDirectionsUrl = (() => {
    const dest =
      plan?.isMultiStop && plan?.secondaryStore
        ? plan.secondaryStore
        : plan?.primaryStore;
    if (!dest?.location) return null;
    const engine = transportMode === 'walk' ? 'fossgis_osrm_foot' : 'fossgis_osrm_car';
    return `https://www.openstreetmap.org/directions?engine=${engine}&route=${originPoint.lat.toFixed(
      5
    )}%2C${originPoint.lng.toFixed(5)}%3B${dest.location.lat.toFixed(
      5
    )}%2C${dest.location.lng.toFixed(5)}`;
  })();

  const routeGeometry: LatLngPoint[] | undefined =
    liveRoute?.geometry && liveRoute.geometry.length >= 2
      ? liveRoute.geometry
      : stops.length > 0
      ? [originPoint, ...stops, originPoint]
      : undefined;

  const turnByTurnSteps = (liveRoute?.legs || [])
    .flatMap((leg, legIdx) =>
      (leg.steps || []).slice(0, 4).map((step, stepIdx) => ({
        key: `${legIdx}-${stepIdx}`,
        legIdx,
        instruction: step.instruction,
        distanceMeters: step.distanceMeters,
      }))
    )
    .slice(0, 8);

  const attributionLabel =
    liveRoute?.attribution ||
    (effectiveRouteSource === 'verified_map_route'
      ? 'Powered by Google Maps'
      : effectiveRouteSource === 'osm_free_route'
      ? 'Routing via OSRM · Map © OpenStreetMap contributors'
      : 'Approximate distance (Haversine × 1.32) · Map © OpenStreetMap contributors');

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/60 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 bg-[#C85200] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Navigation className="h-4 w-4 text-amber-200 fill-amber-200" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-amber-100 uppercase tracking-wider">
                  {routeBadgeLabel}
                </span>
                {plan?.isMultiStop && (
                  <span className="text-[9px] font-extrabold bg-white/20 px-1.5 py-0.5 rounded-full">
                    2-Stop Split
                  </span>
                )}
              </div>
              <h3 className="text-sm font-black text-white leading-tight truncate">
                {plan?.displayStoreTitle || storeName}
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/90 transition shrink-0"
            aria-label="Close route modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Route Details Body */}
        <div className="p-4 space-y-4 overflow-y-auto bg-[#FAF9F5]">
          {isLoadingRoute && (
            <div className="rounded-xl bg-white border border-stone-200 px-3 py-2.5 flex items-center gap-2 text-xs text-stone-700">
              <Loader2 className="h-4 w-4 animate-spin text-[#C85200]" />
              <span>Calculating free road route (OSRM / OpenStreetMap)...</span>
            </div>
          )}

          {(routeError || liveRoute?.approximationNote) && !isLoadingRoute && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 flex items-start gap-2 text-[11px] text-amber-950">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
              <span>
                {liveRoute?.approximationNote ||
                  `${routeError} Showing clearly labelled approximate guidance.`}
              </span>
            </div>
          )}

          {/* Interactive OpenStreetMap Preview */}
          {stops.length > 0 && (
            <OpenStreetMapView
              center={originPoint}
              zoom={13}
              markers={mapMarkers}
              routeGeometry={routeGeometry}
              routeSource={effectiveRouteSource}
              heightClass="h-44"
              caption={
                isRoadRouted
                  ? 'Solid green line: road-routed path'
                  : 'Dashed amber line: approximate straight-line path (distance × 1.32 Kandy factor)'
              }
            />
          )}

          <div className="grid grid-cols-3 gap-2 text-center bg-white rounded-2xl p-3 border border-stone-200/70 shadow-2xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                {isRoadRouted ? 'Road Time' : 'Approx. Time'}
              </span>
              <p className="text-sm font-black text-[#C85200] mt-0.5">{timeLabel}</p>
            </div>
            <div className="border-x border-stone-200">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                {isRoadRouted ? 'Road Loop' : 'Approx. Loop'}
              </span>
              <p className="text-sm font-black text-stone-900 mt-0.5">{distanceLabel}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Parking
              </span>
              <p
                className={`text-sm font-black mt-0.5 ${
                  parkingDisplay.activeLevel === 'Easy'
                    ? 'text-emerald-700'
                    : parkingDisplay.activeLevel === 'Limited'
                    ? 'text-amber-700'
                    : parkingDisplay.activeLevel === 'Difficult'
                    ? 'text-rose-700'
                    : 'text-stone-700'
                }`}
              >
                {parkingDisplay.activeLevel || 'Unknown'}
              </p>
            </div>
          </div>

          {plan && (
            <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 p-3 flex items-start gap-2.5 text-[11px] text-emerald-950">
              <Leaf className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Trip Sustainability ({roundTripKm} km round-trip · {routeBadgeLabel})
                </p>
                <p className="text-[10px] text-emerald-900 mt-0.5">
                  Est. fuel: {plan.sustainability.estimatedFuelLitres.toFixed(2)} L (Rs.{' '}
                  {plan.sustainability.estimatedFuelCostLkr}) · Est. emissions:{' '}
                  {formatCo2(plan.sustainability.estimatedCo2Grams)}
                  {plan.sustainability.co2SavedGrams > 0
                    ? ` (saves ~${formatCo2(plan.sustainability.co2SavedGrams)} vs baseline loop)`
                    : ''}
                  .
                </p>
              </div>
            </div>
          )}

          {/* Step-by-Step Stop Itinerary */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-stone-900 uppercase tracking-wider">
                {plan?.isMultiStop ? '2-Stop Shopping Itinerary' : 'Step-by-step itinerary'}
              </h4>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                  isRoadRouted
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border-amber-300'
                }`}
              >
                {routeBadgeLabel}
              </span>
            </div>

            <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#FDBA74]">
              <div className="relative">
                <span className="absolute -left-6 top-0.5 h-4 w-4 rounded-full bg-[#C85200] text-white text-[10px] font-bold flex items-center justify-center ring-4 ring-white">
                  1
                </span>
                <p className="text-xs font-bold text-stone-900">Depart {originLocation}</p>
                <p className="text-[11px] text-stone-500">
                  Head toward {plan?.primaryStore.address || 'Kandy Town'}
                  {liveRoute?.legs?.[0]
                    ? ` (${(liveRoute.legs[0].distanceMeters / 1000).toFixed(1)} km · ${Math.max(
                        1,
                        Math.round(liveRoute.legs[0].durationSeconds / 60)
                      )} min)`
                    : ` (${distanceLabel})`}
                </p>
              </div>

              <div className="relative">
                <span className="absolute -left-6 top-0.5 h-4 w-4 rounded-full bg-[#C85200] text-white text-[10px] font-bold flex items-center justify-center ring-4 ring-white">
                  2
                </span>
                <div className="p-2.5 rounded-xl bg-[#FFF4EB] border border-[#C85200]/25">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-black text-[#C85200]">
                      Stop 1: {plan?.primaryStore.name || storeName}
                    </p>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0">
                      {plan?.primaryStore.crowdLevel || 'Check queue'}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 mt-1">
                    {plan?.isMultiStop
                      ? `${
                          plan.lineItems.filter((li) => li.storeId === plan.primaryStore.id).length
                        } items assigned here`
                      : pricedSummary}
                  </p>
                  {plan?.primaryStore.collectionNotes && (
                    <p className="text-[10px] font-semibold text-teal-800 mt-1">
                      Pickup note: {plan.primaryStore.collectionNotes}
                    </p>
                  )}
                </div>
              </div>

              {plan?.isMultiStop && plan.secondaryStore && (
                <div className="relative">
                  <span className="absolute -left-6 top-0.5 h-4 w-4 rounded-full bg-[#143B2A] text-white text-[10px] font-bold flex items-center justify-center ring-4 ring-white">
                    3
                  </span>
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-black text-[#143B2A]">
                        Stop 2: {plan.secondaryStore.name}
                      </p>
                      {liveRoute?.legs?.[1] && (
                        <span className="text-[10px] font-bold text-emerald-800 bg-white px-1.5 py-0.5 rounded border border-emerald-200 shrink-0">
                          {(liveRoute.legs[1].distanceMeters / 1000).toFixed(1)} km leg
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-600 mt-1">
                      {
                        plan.lineItems.filter((li) => li.storeId === plan.secondaryStore?.id).length
                      }{' '}
                      items assigned here to complete basket ({pricedSummary})
                    </p>
                  </div>
                </div>
              )}

              <div className="relative">
                <span className="absolute -left-6 top-0.5 h-4 w-4 rounded-full bg-stone-300 text-stone-700 text-[10px] font-bold flex items-center justify-center ring-4 ring-white">
                  {plan?.isMultiStop ? '4' : '3'}
                </span>
                <p className="text-xs font-bold text-stone-900">
                  Return / Continue toward {destinationLocation}
                </p>
                <p className="text-[11px] text-stone-500">
                  Share a quick post-visit update after shopping to improve live Kandy accuracy.
                </p>
              </div>
            </div>
          </div>

          {/* Turn-by-turn road steps (OSRM / Optional Google Routes / Approx summary) */}
          {turnByTurnSteps.length > 0 && (
            <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-stone-800 flex items-center gap-1.5">
                  <RouteIcon className="h-3.5 w-3.5 text-[#C85200]" />
                  {isRoadRouted ? 'Road Directions Preview' : 'Approximate Leg Summary'}
                </span>
                <span className="text-[10px] text-stone-400 font-semibold truncate">
                  {routeBadgeLabel}
                </span>
              </div>
              <ol className="space-y-1.5 text-[11px] text-stone-700 list-decimal list-inside">
                {turnByTurnSteps.map((s) => (
                  <li key={s.key} className="leading-snug">
                    <span>{s.instruction}</span>
                    {s.distanceMeters > 0 && (
                      <span className="text-stone-400 ml-1">
                        ({s.distanceMeters >= 1000 ? `${(s.distanceMeters / 1000).toFixed(1)} km` : `${s.distanceMeters} m`})
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Parking Guidance Card */}
          <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3 flex items-start gap-2.5">
            <Car className="h-4 w-4 text-[#C85200] shrink-0 mt-0.5" />
            <div className="text-[11px] text-stone-800 leading-snug space-y-0.5">
              <p>
                <strong>{parkingDisplay.capacityLine}</strong> <span>{parkingDisplay.statusLine}</span>
              </p>
              {parkingDisplay.isPrediction && parkingDisplay.predictionMeta && (
                <p className="text-[10px] text-amber-900 font-semibold">
                  {parkingDisplay.predictionMeta}
                </p>
              )}
            </div>
          </div>

          {/* External OpenStreetMap Directions Link + Attribution */}
          <div className="flex items-center justify-between gap-2 px-1 text-[10px]">
            <span className="text-stone-500 flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{attributionLabel}</span>
            </span>
            {osmDirectionsUrl && (
              <a
                href={osmDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#C85200] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Open in OSM</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/* Modal Actions */}
        <div className="p-4 border-t border-stone-200 bg-white flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded-2xl bg-white border border-stone-300 py-3 text-xs font-bold text-stone-700 hover:bg-stone-50 transition"
          >
            Close guidance
          </button>
          <button
            onClick={() => {
              onClose();
              if (onMarkArrived) {
                onMarkArrived();
              }
            }}
            className="flex-1 rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-3 text-xs font-black text-white shadow-md shadow-orange-950/20 transition flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-amber-200" />
            <span>Mark Arrived</span>
          </button>
        </div>
      </div>
    </div>
  );
}
