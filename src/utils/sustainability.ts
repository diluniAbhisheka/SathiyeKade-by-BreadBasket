import { TransportMode } from '../types';

export interface SustainabilityAssumptions {
  petrolPricePerLitreLkr: number; // Sri Lanka retail petrol baseline (configurable)
  emissionFactorKgCo2PerLitre: number; // Standard petrol combustion factor (DEFRA/EPA ~2.31 kg CO2/L)
  fuelEconomyKmPerLitre: Record<TransportMode, number | null>; // null = zero private vehicle tailpipe fuel
  baselineScenarioLabel: string;
}

export const DEFAULT_SUSTAINABILITY_ASSUMPTIONS: SustainabilityAssumptions = {
  petrolPricePerLitreLkr: 370,
  emissionFactorKgCo2PerLitre: 2.31,
  fuelEconomyKmPerLitre: {
    car: 12, // Typical Kandy urban/hill-country stop-start car economy (km/L)
    tuktuk: 28, // Typical 4-stroke Sri Lankan three-wheeler economy (km/L)
    walk: null, // Walking / public bus marginal tailpipe fuel treated as 0 for private vehicle comparison
  },
  baselineScenarioLabel: 'Unoptimized Kandy multi-stop baseline (2-stop town + Peradeniya loop, ~4.2 km round-trip)',
};

export interface TripSustainabilityImpact {
  roundTripDistanceKm: number;
  baselineDistanceKm: number;
  distanceDeltaKm: number; // Positive = km saved vs baseline; negative = extra km driven
  estimatedFuelLitres: number;
  estimatedFuelCostLkr: number;
  estimatedCo2Grams: number;
  baselineFuelLitres: number;
  baselineFuelCostLkr: number;
  baselineCo2Grams: number;
  co2SavedGrams: number; // Positive = emissions avoided vs baseline
  fuelSavedLitres: number;
  fuelCostSavedLkr: number;
  transportMode: TransportMode;
  isEstimated: true;
  methodologyNote: string;
}

/**
 * Calculates estimated fuel consumption, fuel cost, and CO2 emissions for a shopping trip
 * compared against a clearly defined Kandy shopping baseline.
 * All outputs are explicitly marked as estimated values derived from configurable assumptions.
 */
export function calculateTripSustainability(
  oneWayDistanceKm: number,
  extraDetourKm: number,
  transportMode: TransportMode,
  baselineRoundTripKm: number,
  assumptions: SustainabilityAssumptions = DEFAULT_SUSTAINABILITY_ASSUMPTIONS
): TripSustainabilityImpact {
  const safeOneWay = Math.max(0.1, Number.isFinite(oneWayDistanceKm) ? oneWayDistanceKm : 1.0);
  const safeDetour = Math.max(0, Number.isFinite(extraDetourKm) ? extraDetourKm : 0);
  const roundTripDistanceKm = Math.round((safeOneWay * 2 + safeDetour) * 100) / 100;
  const baselineDistanceKm = Math.round(Math.max(roundTripDistanceKm, baselineRoundTripKm) * 100) / 100;

  const kmPerL = assumptions.fuelEconomyKmPerLitre[transportMode];

  const calcFuelL = (distKm: number) => (kmPerL && kmPerL > 0 ? distKm / kmPerL : 0);
  const estimatedFuelLitres = Math.round(calcFuelL(roundTripDistanceKm) * 1000) / 1000;
  const baselineFuelLitres = Math.round(calcFuelL(baselineDistanceKm) * 1000) / 1000;

  const estimatedFuelCostLkr = Math.round(estimatedFuelLitres * assumptions.petrolPricePerLitreLkr);
  const baselineFuelCostLkr = Math.round(baselineFuelLitres * assumptions.petrolPricePerLitreLkr);

  const estimatedCo2Grams = Math.round(estimatedFuelLitres * assumptions.emissionFactorKgCo2PerLitre * 1000);
  const baselineCo2Grams = Math.round(baselineFuelLitres * assumptions.emissionFactorKgCo2PerLitre * 1000);

  const distanceDeltaKm = Math.round((baselineDistanceKm - roundTripDistanceKm) * 100) / 100;
  const fuelSavedLitres = Math.round((baselineFuelLitres - estimatedFuelLitres) * 1000) / 1000;
  const fuelCostSavedLkr = baselineFuelCostLkr - estimatedFuelCostLkr;
  const co2SavedGrams = baselineCo2Grams - estimatedCo2Grams;

  const modeNote =
    transportMode === 'walk'
      ? 'Estimated 0 g private-vehicle CO₂ (Walk / Bus mode).'
      : `Estimated using ${kmPerL} km/L (${transportMode === 'car' ? 'Car' : 'Three-wheeler'}), Rs. ${assumptions.petrolPricePerLitreLkr}/L petrol, and ${assumptions.emissionFactorKgCo2PerLitre} kg CO₂/L.`;

  return {
    roundTripDistanceKm,
    baselineDistanceKm,
    distanceDeltaKm,
    estimatedFuelLitres,
    estimatedFuelCostLkr,
    estimatedCo2Grams,
    baselineFuelLitres,
    baselineFuelCostLkr,
    baselineCo2Grams,
    co2SavedGrams,
    fuelSavedLitres,
    fuelCostSavedLkr,
    transportMode,
    isEstimated: true,
    methodologyNote: modeNote,
  };
}

export function formatCo2(grams: number): string {
  const abs = Math.abs(grams);
  if (abs >= 1000) {
    return `${(grams / 1000).toFixed(2)} kg CO₂`;
  }
  return `${Math.round(grams)} g CO₂`;
}
