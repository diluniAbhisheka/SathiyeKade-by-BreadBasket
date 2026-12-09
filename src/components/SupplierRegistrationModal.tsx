import React, { useState } from 'react';
import {
  X,
  MapPin,
  Store,
  Sprout,
  Tractor,
  ShoppingCart,
  Clock,
  CreditCard,
  Car,
  CheckCircle2,
  Cloud,
  Sparkles,
} from 'lucide-react';
import { LatLngPoint, ParkingType, SupplierProfile, SupplierType } from '../types';
import { KANDY_ORIGIN_COORDS } from '../utils/kandyRecommendations';
import { OpenStreetMapView } from './OpenStreetMapView';

interface SupplierRegistrationModalProps {
  existingProfile?: SupplierProfile | null;
  isSignedIn: boolean;
  onClose: () => void;
  onSave: (
    profile: Omit<SupplierProfile, 'id' | 'ownerUid' | 'verifiedSupplier' | 'source' | 'updatedAtLabel'> & {
      id?: string;
    }
  ) => Promise<void> | void;
}

const SUPPLIER_TYPES: Array<{
  id: SupplierType;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  defaultHours: string;
  defaultCard: boolean;
  defaultSpots: number;
  defaultParking: ParkingType;
  placeholderName: string;
  placeholderNotes: string;
}> = [
  {
    id: 'supermarket',
    label: 'Supermarket',
    subtitle: 'Full range groceries & card',
    icon: <ShoppingCart className="w-4 h-4" />,
    defaultHours: '8:00 AM - 9:30 PM',
    defaultCard: true,
    defaultSpots: 25,
    defaultParking: 'covered',
    placeholderName: 'e.g., Peradeniya Fresh Mart',
    placeholderNotes: 'e.g., Main entrance customer parking & express checkout',
  },
  {
    id: 'kade',
    label: 'Neighborhood Kade',
    subtitle: 'Local grocery & daily staples',
    icon: <Store className="w-4 h-4" />,
    defaultHours: '6:30 AM - 8:30 PM',
    defaultCard: false,
    defaultSpots: 3,
    defaultParking: 'street',
    placeholderName: "e.g., Saman's Corner Kade",
    placeholderNotes: 'e.g., Opposite bus halt, quick roadside pickup available',
  },
  {
    id: 'farmer',
    label: 'Local Farmer',
    subtitle: 'Direct farm gate harvest',
    icon: <Tractor className="w-4 h-4" />,
    defaultHours: '6:00 AM - 12:30 PM',
    defaultCard: false,
    defaultSpots: 4,
    defaultParking: 'open-air',
    placeholderName: 'e.g., Hanthana Hilltop Vegetable Farm',
    placeholderNotes: 'e.g., Morning harvest pickup at farm shed, bring reusable bag',
  },
  {
    id: 'home_gardener',
    label: 'Home Gardener',
    subtitle: 'Backyard organic surplus',
    icon: <Sprout className="w-4 h-4" />,
    defaultHours: '7:00 AM - 11:00 AM & 4:00 PM - 6:30 PM',
    defaultCard: false,
    defaultSpots: 1,
    defaultParking: 'street',
    placeholderName: 'e.g., Kumari Organic Home Garden',
    placeholderNotes: 'e.g., Front gate collection for gotukola, king coconuts & curry leaves',
  },
];

const EXTRA_KANDY_ZONES: Record<string, LatLngPoint> = {
  ...KANDY_ORIGIN_COORDS,
  'Hanthana / Heerassagala': { lat: 7.2675, lng: 80.6258 },
  'Ampitiya / Tennekumbura': { lat: 7.2812, lng: 80.6624 },
  'Gannoruwa / Peradeniya': { lat: 7.2784, lng: 80.5988 },
};

export const SupplierRegistrationModal: React.FC<SupplierRegistrationModalProps> = ({
  existingProfile,
  isSignedIn,
  onClose,
  onSave,
}) => {
  const [supplierType, setSupplierType] = useState<SupplierType>(
    existingProfile?.supplierType || 'farmer'
  );
  const [name, setName] = useState(existingProfile?.name || '');
  const [zone, setZone] = useState(existingProfile?.zone || 'Peradeniya Road');
  const [collectionAddress, setCollectionAddress] = useState(
    existingProfile?.collectionAddress || ''
  );
  const [collectionNotes, setCollectionNotes] = useState(existingProfile?.collectionNotes || '');
  const [location, setLocation] = useState<LatLngPoint>(
    existingProfile?.location || EXTRA_KANDY_ZONES['Peradeniya Road']
  );
  const [openingHours, setOpeningHours] = useState(
    existingProfile?.openingHours || '6:30 AM - 1:00 PM'
  );
  const [acceptsCard, setAcceptsCard] = useState(existingProfile?.acceptsCard ?? false);
  const [parkingSpots, setParkingSpots] = useState(
    existingProfile?.parkingSpots !== undefined ? String(existingProfile.parkingSpots) : '3'
  );
  const [parkingType, setParkingType] = useState<ParkingType>(
    existingProfile?.parkingType || 'open-air'
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeTypeMeta =
    SUPPLIER_TYPES.find((t) => t.id === supplierType) || SUPPLIER_TYPES[1];

  const handleSelectType = (nextType: SupplierType) => {
    setSupplierType(nextType);
    if (!existingProfile) {
      const meta = SUPPLIER_TYPES.find((t) => t.id === nextType);
      if (meta) {
        setOpeningHours(meta.defaultHours);
        setAcceptsCard(meta.defaultCard);
        setParkingSpots(String(meta.defaultSpots));
        setParkingType(meta.defaultParking);
      }
    }
  };

  const handleZoneChange = (nextZone: string) => {
    setZone(nextZone);
    const preset = EXTRA_KANDY_ZONES[nextZone];
    if (preset) {
      setLocation(preset);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim()) {
      setErrorMsg('Please enter your shop, farm, or garden name.');
      return;
    }
    if (!collectionAddress.trim()) {
      setErrorMsg('Please enter a collection address or landmark in Kandy.');
      return;
    }
    if (
      !Number.isFinite(location.lat) ||
      !Number.isFinite(location.lng) ||
      location.lat < -90 ||
      location.lat > 90 ||
      location.lng < -180 ||
      location.lng > 180
    ) {
      setErrorMsg('Please choose a valid collection pin on the map.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        id: existingProfile?.id,
        name: name.trim(),
        supplierType,
        zone,
        collectionAddress: collectionAddress.trim(),
        collectionNotes: collectionNotes.trim() || undefined,
        location,
        openingHours: openingHours.trim() || activeTypeMeta.defaultHours,
        acceptsCard,
        parkingSpots: Math.max(0, Math.min(500, parseInt(parkingSpots, 10) || 0)),
        parkingType,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save supplier profile right now.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#FAF9F5] w-full max-w-[430px] max-h-[92vh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-[#E7E5E4]">
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#E7E5E4] flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-extrabold text-[#1C1917] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#C85200]" />
              {existingProfile ? 'Edit Shop & Pickup Details' : 'Add a Shop, Farm or Home Garden'}
            </h2>
            <p className="text-[11px] text-[#57534E] mt-0.5">
              {existingProfile
                ? 'Update your seller type, address, map location, hours, or parking'
                : 'Pin where Kandy shoppers can buy or pick up your groceries'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F5F4] flex items-center justify-center text-[#57534E] hover:text-[#1C1917]"
            aria-label="Close supplier details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Persistence banner */}
          <div className="rounded-xl px-3 py-2 bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] text-[#065F46] flex items-start gap-2">
            {isSignedIn ? (
              <Cloud className="w-4 h-4 shrink-0 mt-0.5 text-[#059669]" />
            ) : (
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#059669]" />
            )}
            <span>
              {isSignedIn
                ? 'Signed in: your shop details & map location sync to Firebase Firestore.'
                : 'Demo Mode: saves directly on this device so shoppers can see your location right away. Sign in with Google anytime to sync to the cloud.'}
            </span>
          </div>

          {errorMsg && (
            <div className="rounded-xl px-3 py-2 bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          {/* 1. Supplier Type */}
          <div>
            <label className="block text-xs font-bold text-[#1C1917] mb-2">
              1. Business / Seller Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              {SUPPLIER_TYPES.map((t) => {
                const selected = supplierType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectType(t.id)}
                    className={`text-left p-2.5 rounded-xl border transition-all ${
                      selected
                        ? 'bg-[#FFF7ED] border-[#C85200] ring-1 ring-[#C85200]'
                        : 'bg-white border-[#E7E5E4] hover:border-[#D6D3D1]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={selected ? 'text-[#C85200]' : 'text-[#57534E]'}>
                        {t.icon}
                      </span>
                      <span className="text-xs font-extrabold text-[#1C1917]">{t.label}</span>
                    </div>
                    <p className="text-[10px] text-[#57534E] mt-0.5 leading-snug">{t.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Name & Zone */}
          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-bold text-[#1C1917] mb-1">
                2. Shop / Farm / Garden Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={activeTypeMeta.placeholderName}
                maxLength={120}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D3D1] bg-white text-sm text-[#1C1917] focus:outline-none focus:border-[#C85200]"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-[#1C1917] mb-1">
                  Kandy Area / Zone
                </label>
                <select
                  value={zone}
                  onChange={(e) => handleZoneChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D3D1] bg-white text-sm text-[#1C1917] focus:outline-none focus:border-[#C85200]"
                >
                  {Object.keys(EXTRA_KANDY_ZONES).map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C1917] mb-1">
                  Shop / Pickup Address or Landmark
                </label>
                <input
                  type="text"
                  value={collectionAddress}
                  onChange={(e) => setCollectionAddress(e.target.value)}
                  placeholder="e.g., No. 42, Gannoruwa Road, near Peradeniya Bridge"
                  maxLength={180}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D3D1] bg-white text-sm text-[#1C1917] focus:outline-none focus:border-[#C85200]"
                />
              </div>
            </div>
          </div>

          {/* 3. OpenStreetMap Location Picker */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-[#1C1917]">
                3. Pin Your Location on the Map
              </label>
              <span className="text-[10px] font-mono text-[#57534E]">
                {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
              </span>
            </div>
            <p className="text-[11px] text-[#57534E] mb-1.5">
              Tap where customers come to shop or pick up orders (used to calculate distance &amp; directions).
            </p>
            <OpenStreetMapView
              center={location}
              zoom={14}
              interactivePicker
              pickedLocation={location}
              onPickLocation={(pt) => setLocation(pt)}
              heightClass="h-44"
              caption="Tap anywhere on the map to move your pin"
            />
          </div>

          {/* 4. Pickup Instructions, Hours & Parking */}
          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-bold text-[#1C1917] mb-1">
                Pickup / Arrival Note for Shoppers (optional)
              </label>
              <input
                type="text"
                value={collectionNotes}
                onChange={(e) => setCollectionNotes(e.target.value)}
                placeholder={activeTypeMeta.placeholderNotes}
                maxLength={240}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D6D3D1] bg-white text-xs text-[#1C1917] focus:outline-none focus:border-[#C85200]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1C1917] mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#57534E]" />
                Opening / Collection Hours
              </label>
              <input
                type="text"
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                placeholder="e.g., 6:30 AM - 12:30 PM"
                maxLength={100}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D6D3D1] bg-white text-xs text-[#1C1917] focus:outline-none focus:border-[#C85200]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-[#1C1917] mb-1 flex items-center gap-1">
                  <Car className="w-3.5 h-3.5 text-[#57534E]" />
                  Parking Spots
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={parkingSpots}
                  onChange={(e) => setParkingSpots(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6D3D1] bg-white text-xs text-[#1C1917] focus:outline-none focus:border-[#C85200]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1C1917] mb-1">
                  Parking Type
                </label>
                <select
                  value={parkingType}
                  onChange={(e) => setParkingType(e.target.value as ParkingType)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6D3D1] bg-white text-xs text-[#1C1917] focus:outline-none focus:border-[#C85200]"
                >
                  <option value="street">Roadside / Gate</option>
                  <option value="open-air">Open-air Yard</option>
                  <option value="covered">Covered Lot</option>
                  <option value="basement">Basement</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAcceptsCard(!acceptsCard)}
              className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-xs font-bold transition-colors ${
                acceptsCard
                  ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8]'
                  : 'bg-white border-[#E7E5E4] text-[#57534E]'
              }`}
            >
              <span className="flex items-center gap-2">
                <CreditCard className="w-4 h-4" />
                Accepts Card / QR Payments
              </span>
              <span>{acceptsCard ? 'Yes (Card + Cash)' : 'Cash Only'}</span>
            </button>
          </div>

          <p className="text-[10px] text-[#78716C] leading-relaxed">
            Responsible listing rule: registering a supplier creates your profile &amp; collection point only. Sathiye Kade never invents prices for your produce — add your actual rates in the Merchant Prices tab or via CSV import.
          </p>

          {/* Submit */}
          <div className="pt-1 pb-2 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl border border-[#D6D3D1] bg-white text-xs font-bold text-[#57534E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-[2] py-3 rounded-xl bg-[#C85200] text-white text-xs font-extrabold shadow-sm hover:bg-[#A84300] disabled:opacity-60 flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isSaving
                ? 'Saving...'
                : existingProfile
                ? 'Save Changes'
                : 'Add Location'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
