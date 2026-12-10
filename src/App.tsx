import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Car,
  Check,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  CreditCard,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Flame,
  Home,
  Layers,
  Leaf,
  Lightbulb,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Mic,
  Package,
  Percent,
  Phone,
  Plus,
  RefreshCw,
  Route,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Sprout,
  Store,
  Tag,
  TrendingUp,
  User,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  DEMO_SEARCH_TRENDS,
  FRESH_STORIES,
  INITIAL_CLEARANCE_ITEMS,
  INITIAL_COMMUNITY_COMMENTS,
  INITIAL_GROCERY_LIST,
  INITIAL_MERCHANT_PRODUCTS,
  TRANSLATIONS,
} from './data/mockData';
import {
  ClearanceItem,
  CommunityComment,
  DiscoveredPlaceShop,
  ExtractedGroceryItem,
  FreshArrivalStory,
  GroceryItem,
  Language,
  LatLngPoint,
  MerchantProduct,
  MerchantTab,
  ParkingType,
  RouteMatrixEntryClient,
  Screen,
  ShopperTab,
  ShopPriceRecord,
  StoreParkingInfo,
  SupplierProfile,
  SupplierType,
  TransportMode,
  UserRole,
  VendorPrice,
  CommunityUpdateReport,
} from './types';
import { GroceryBagLogo } from './components/GroceryBagLogo';
import { StoryViewerModal } from './components/StoryViewerModal';
import { ScannerModal } from './components/ScannerModal';
import { BroadcastStoryModal } from './components/BroadcastStoryModal';
import { AddProductModal } from './components/AddProductModal';
import { EditMatchModal } from './components/EditMatchModal';
import { CsvPriceImportModal } from './components/CsvPriceImportModal';
import {
  ConfirmedReceiptPriceRow,
  ReceiptPriceReviewModal,
} from './components/ReceiptPriceReviewModal';
import { PreferencesScreen, PRIORITY_OPTIONS } from './components/PreferencesScreen';
import { RecommendationScreen } from './components/RecommendationScreen';
import { WhyRecommendedScreen } from './components/WhyRecommendedScreen';
import { RouteNavigationModal } from './components/RouteNavigationModal';
import { PostVisitFeedbackScreen } from './components/PostVisitFeedbackScreen';
import { SupplierRegistrationModal } from './components/SupplierRegistrationModal';
import { OpenStreetMapView } from './components/OpenStreetMapView';
import {
  buildMergedKandyStores,
  EvaluatedShoppingPlan,
  evaluateKandyShoppingPlans,
  formatParkingTypeLabel,
  formatStoreParking,
  formatSupplierTypeLabel,
  getStoreParkingInfo,
  getVendorPricesForItem,
  KANDY_ORIGIN_COORDS,
} from './utils/kandyRecommendations';
import { ParsedCsvPriceRow } from './utils/csvPriceImporter';
import { buildGroceryItemFromMatch, matchGroceryInput } from './utils/productMatcher';
import {
  DEFAULT_SUSTAINABILITY_ASSUMPTIONS,
  formatCo2,
  SustainabilityAssumptions,
} from './utils/sustainability';
import { auth, signInWithGoogle, signOutFirebase, testFirestoreConnection } from './firebase';
import {
  deleteShoppingListItem,
  ensureMerchantProfile,
  loadCommunityReports,
  loadPublicMerchantProducts,
  loadShopParkingConfigs,
  loadShopPrices,
  loadSupplierProfiles,
  loadUserPreferences,
  loadUserShoppingList,
  publishCommunityReport,
  recordPriceUpdateLog,
  recordReceiptSubmissionAudit,
  recordStockReportLog,
  saveMerchantProductToFirestore,
  saveShopParkingConfig,
  saveShopPriceRecord,
  saveSupplierProfile,
  saveUserPreferences,
  upsertShoppingListItem,
} from './services/firestoreService';
import {
  clearMapsClientErrorLatch,
  fetchDiscoveredKandyShops,
  fetchRouteMatrix,
} from './services/mapsClient';

const LOCAL_SUPPLIERS_STORAGE_KEY = 'sathiye_kade_local_suppliers_v1';

const DEMO_SEED_SUPPLIERS: SupplierProfile[] = [
  {
    id: 'demo_farmer_peradeniya',
    name: 'Bandara Peradeniya Hill Farm (Demo)',
    supplierType: 'farmer',
    zone: 'Peradeniya Road',
    collectionAddress: 'Old Galaha Road Junction, Peradeniya, Kandy',
    collectionNotes: 'Morning harvest pickup near botanical garden gate. Bring reusable cloth bag.',
    location: { lat: 7.2698, lng: 80.5969 },
    openingHours: '6:00 AM - 12:30 PM',
    acceptsCard: false,
    parkingSpots: 4,
    parkingType: 'open-air',
    verifiedSupplier: false,
    source: 'demo',
    updatedAtLabel: 'Demo local producer',
  },
  {
    id: 'demo_gardener_hanthana',
    name: "Nimali's Hanthana Home Garden (Demo)",
    supplierType: 'home_gardener',
    zone: 'Kandy City Centre',
    collectionAddress: 'Lower Hanthana Road, Kandy',
    collectionNotes: 'Evening gate pickup for chemical-free greens, curry leaves, and jakfruit.',
    location: { lat: 7.2836, lng: 80.6295 },
    openingHours: '4:00 PM - 7:00 PM',
    acceptsCard: false,
    parkingSpots: 2,
    parkingType: 'street',
    verifiedSupplier: false,
    source: 'demo',
    updatedAtLabel: 'Demo home gardener',
  },
];

function loadLocalSuppliersFromStorage(): SupplierProfile[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_SUPPLIERS_STORAGE_KEY);
    if (!raw) return DEMO_SEED_SUPPLIERS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEMO_SEED_SUPPLIERS;
    return parsed as SupplierProfile[];
  } catch {
    return DEMO_SEED_SUPPLIERS;
  }
}

export default function App() {
  // Navigation & Role State
  const [role, setRole] = useState<UserRole>('shopper');
  const [currentScreen, setCurrentScreen] = useState<Screen>('splash');
  const [shopperTab, setShopperTab] = useState<ShopperTab>('home');
  const [merchantTab, setMerchantTab] = useState<MerchantTab>('dashboard');
  const [language, setLanguage] = useState<Language>('en');

  // Auth & Firebase Cloud Sync State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authEmail, setAuthEmail] = useState('kasun.p@gmail.com');
  const [authPassword, setAuthPassword] = useState('••••••••••••');
  const [showPassword, setShowPassword] = useState(false);
  const [userName, setUserName] = useState('Kasun');
  const [transportMode, setTransportMode] = useState<TransportMode>('car');
  const [sustainabilityAssumptions, setSustainabilityAssumptions] = useState<SustainabilityAssumptions>(
    DEFAULT_SUSTAINABILITY_ASSUMPTIONS
  );
  const [selectedPlanForDetails, setSelectedPlanForDetails] =
    useState<EvaluatedShoppingPlan | null>(null);

  // Seller / Supplier Account Profile State (Set once during Sign-Up, editable anytime in Dashboard)
  const [myMerchantSupplierId, setMyMerchantSupplierId] = useState('merchant_own_profile');
  const [merchantShopName, setMerchantShopName] = useState("Kamal's Kade");
  const [merchantSupplierType, setMerchantSupplierType] = useState<SupplierType>('kade');
  const [merchantZone, setMerchantZone] = useState('Katugastota');
  const [merchantAddress, setMerchantAddress] = useState('Katugastota Road, Kandy');
  const [merchantPickupNotes, setMerchantPickupNotes] = useState('');
  const [merchantHours, setMerchantHours] = useState('6:30 AM - 8:30 PM');
  const [merchantAcceptsCard, setMerchantAcceptsCard] = useState(false);
  const [merchantLocation, setMerchantLocation] = useState<LatLngPoint>({
    lat: 7.3198,
    lng: 80.6256,
  });
  const [merchantParkingSpots, setMerchantParkingSpots] = useState<number>(12);
  const [merchantParkingType, setMerchantParkingType] = useState<ParkingType>('open-air');
  const [isEditingMerchantParking, setIsEditingMerchantParking] = useState(false);

  // Live Store Parking Overrides (updated by merchant registration/edit & shopper post-visit reports)
  const [storeParkingOverrides, setStoreParkingOverrides] = useState<Record<string, StoreParkingInfo>>({
    "Kamal's Kade": {
      totalSpots: 12,
      parkingType: 'open-air',
      recentReport: {
        level: 'Easy',
        timeAgo: '10 min ago',
        minutesAgo: 10,
      },
      prediction: {
        hasEnoughAccurateReports: true,
        reportCount: 27,
        accuracyPercent: 89,
        usualLevelAtThisTime: 'Easy',
      },
    },
  });

  // Shopper State
  const [groceryList, setGroceryList] = useState<GroceryItem[]>(INITIAL_GROCERY_LIST);
  const [listInputText, setListInputText] = useState('');
  const [clearanceItems, setClearanceItems] = useState<ClearanceItem[]>(INITIAL_CLEARANCE_ITEMS);
  const [clearanceFilter, setClearanceFilter] = useState('All');
  const [clearanceSearch, setClearanceSearch] = useState('');
  const [selectedStory, setSelectedStory] = useState<FreshArrivalStory | null>(null);
  const [activeStoryList, setActiveStoryList] = useState<FreshArrivalStory[]>(FRESH_STORIES);
  const [scannerType, setScannerType] = useState<'camera' | 'mic' | null>(null);
  const [editingMatchItem, setEditingMatchItem] = useState<GroceryItem | null>(null);

  // Preferences & Smart Routing State (Screens 2, 3, 4)
  const [originLocation, setOriginLocation] = useState('Kandy City Centre');
  const [destinationLocation, setDestinationLocation] = useState('Peradeniya Road');
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>(['time', 'money', 'parking']);
  const [timeLimit, setTimeLimit] = useState<'20 min' | '45 min' | 'No rush'>('20 min');
  const [underBudgetToggle, setUnderBudgetToggle] = useState<boolean>(false);
  const [isRouteModalOpen, setIsRouteModalOpen] = useState<boolean>(false);
  const [activeRouteStore, setActiveRouteStore] = useState<string>('Keells – Kandy City Centre');

  const handleTogglePriority = (priorityId: string) => {
    setSelectedPriorities((prev) => {
      if (prev.includes(priorityId)) {
        return prev.filter((id) => id !== priorityId);
      } else {
        return [...prev, priorityId];
      }
    });
  };

  // Selected item index for multi-item price comparison
  const [selectedComparisonIndex, setSelectedComparisonIndex] = useState(0);

  // Shopper Community Notes & Comments State
  const [communityComments, setCommunityComments] = useState<CommunityComment[]>(INITIAL_COMMUNITY_COMMENTS);
  const [newCommentInput, setNewCommentInput] = useState('');

  // Mobile container ref for smooth top scrolling
  const appContainerRef = useRef<HTMLDivElement>(null);

  // Automatically scroll to the top of the page/container whenever currentScreen changes
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    if (appContainerRef.current) {
      appContainerRef.current.scrollTop = 0;
    }
  }, [currentScreen]);

  // Crowdsourced Freshness & Post-Visit Community Reports State
  const [communityReportsList, setCommunityReportsList] = useState<CommunityUpdateReport[]>([
    {
      id: 'rep-1',
      type: 'freshness',
      text: 'Fresh vegetables and tomatoes today',
      author: 'Verified shopper',
      timeAgo: '12 min ago',
      helpfulCount: 8,
      isHelpfulVoted: false,
      storeName: 'Keells – Kandy City Centre',
    },
    {
      id: 'rep-2',
      type: 'parking',
      text: 'Parking was easy before 5 PM',
      author: 'Verified shopper',
      timeAgo: '18 min ago',
      helpfulCount: 5,
      isHelpfulVoted: false,
      storeName: 'Keells – Kandy City Centre',
    },
    {
      id: 'rep-3',
      type: 'crowd',
      text: 'Checkout became busy around 6 PM',
      author: 'Verified shopper',
      timeAgo: '27 min ago',
      helpfulCount: 4,
      isHelpfulVoted: false,
      storeName: 'Keells – Kandy City Centre',
    },
  ]);

  // Role Selection Double-Click / Double-Tap Tracker
  const lastShopperTapRef = useRef<number>(0);
  const lastMerchantTapRef = useRef<number>(0);

  const handleRoleCardClick = (selectedRole: UserRole) => {
    setRole(selectedRole);
    const now = Date.now();
    if (selectedRole === 'shopper') {
      if (now - lastShopperTapRef.current < 350) {
        // Double tapped!
        setCurrentScreen('login');
      }
      lastShopperTapRef.current = now;
    } else {
      if (now - lastMerchantTapRef.current < 350) {
        // Double tapped!
        setCurrentScreen('login');
      }
      lastMerchantTapRef.current = now;
    }
  };

  const handleRoleCardDoubleClick = (selectedRole: UserRole) => {
    setRole(selectedRole);
    setCurrentScreen('login');
  };

  // Merchant State
  const [merchantProducts, setMerchantProducts] = useState<MerchantProduct[]>(INITIAL_MERCHANT_PRODUCTS);
  const [productCategoryFilter, setProductCategoryFilter] = useState('All');
  const [productSearch, setProductSearch] = useState('');
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [tempPriceValue, setTempPriceValue] = useState<number>(0);
  const [isBroadcastOpen, setIsBroadcastOpen] = useState(false);
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierProfile | null>(null);
  const [receiptReviewPayload, setReceiptReviewPayload] = useState<{
    receiptStoreName?: string;
    receiptDate?: string;
    items: ExtractedGroceryItem[];
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Free OpenStreetMap / OSRM (Optional Google Maps) & Registered Suppliers State
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [discoveredShops, setDiscoveredShops] = useState<DiscoveredPlaceShop[]>([]);
  const [registeredSuppliers, setRegisteredSuppliers] = useState<SupplierProfile[]>(() =>
    loadLocalSuppliersFromStorage()
  );
  const [mapsAttribution, setMapsAttribution] = useState<string>('© OpenStreetMap contributors');
  const [mapsProvider, setMapsProvider] = useState<string>('osm_overpass');
  const [mapsFallbackReason, setMapsFallbackReason] = useState<string | undefined>(undefined);
  const [routeMatrix, setRouteMatrix] = useState<Record<string, RouteMatrixEntryClient>>({});
  const [mapsLoading, setMapsLoading] = useState(false);
  const [mapsError, setMapsError] = useState<string | null>(null);
  const [shopPrices, setShopPrices] = useState<ShopPriceRecord[]>([]);
  const lastMapsFetchKeyRef = useRef<string>('');

  // Quick toast notification helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const t = TRANSLATIONS[language];

  // Persist local zero-cost supplier profiles in browser storage
  useEffect(() => {
    try {
      window.localStorage.setItem(
        LOCAL_SUPPLIERS_STORAGE_KEY,
        JSON.stringify(registeredSuppliers)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [registeredSuppliers]);

  // Top-level GMP Demo Key quota banner listener (Case A)
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Load nearby Kandy shops (free OpenStreetMap by default, optional Google Places) & free OSRM / approximate routes
  const loadLiveKandyShopsAndRoutes = async (
    origin: string,
    mode: TransportMode,
    forceRefresh = false,
    suppliersOverride?: SupplierProfile[]
  ) => {
    const activeSuppliers = suppliersOverride || registeredSuppliers;
    const supplierSig = activeSuppliers.map((s) => `${s.id}:${s.location.lat.toFixed(4)}`).join(',');
    const fetchKey = `${origin}|${mode}|${supplierSig}`;
    if (!forceRefresh && lastMapsFetchKeyRef.current === fetchKey) return;
    lastMapsFetchKeyRef.current = fetchKey;

    if (forceRefresh) {
      clearMapsClientErrorLatch();
    }

    setMapsLoading(true);
    setMapsError(null);
    try {
      const discoverRes = await fetchDiscoveredKandyShops({
        originLocation: origin,
        forceRefresh,
      });
      setDiscoveredShops(discoverRes.shops);
      setMapsAttribution(discoverRes.attribution || '© OpenStreetMap contributors');
      setMapsProvider(discoverRes.provider || 'osm_overpass');
      setMapsFallbackReason(discoverRes.fallbackReason);

      const merged = buildMergedKandyStores(discoverRes.shops, activeSuppliers);
      const destinations = merged
        .filter((s) => s.location)
        .slice(0, 20)
        .map((s) => ({
          id: s.placeId || s.id,
          lat: s.location!.lat,
          lng: s.location!.lng,
        }));

      if (destinations.length > 0) {
        const matrixRes = await fetchRouteMatrix({
          originLocation: origin,
          origin: discoverRes.originCenter,
          destinations,
          transportMode: mode,
        });
        const nextMap: Record<string, RouteMatrixEntryClient> = {};
        for (const entry of matrixRes.entries) {
          nextMap[entry.destinationId] = entry;
        }
        setRouteMatrix(nextMap);
        if (matrixRes.fallbackReason && !discoverRes.fallbackReason) {
          setMapsFallbackReason(matrixRes.fallbackReason);
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Live map routing unavailable — using clearly labelled approximate Kandy distances.';
      setMapsError(msg);
    } finally {
      setMapsLoading(false);
    }
  };

  useEffect(() => {
    const isDiscoveryRelevantScreen =
      currentScreen === 'shopper_home' ||
      currentScreen === 'shopper_basket' ||
      currentScreen === 'shopper_preferences' ||
      currentScreen === 'shopper_recommendation' ||
      currentScreen === 'shopper_why_recommended';
    if (!isDiscoveryRelevantScreen) return;
    void loadLiveKandyShopsAndRoutes(originLocation, transportMode, false);
  }, [currentScreen, originLocation, transportMode, registeredSuppliers]);

  // Firebase connection probe, public Firestore data load, and Auth subscription
  useEffect(() => {
    let active = true;
    testFirestoreConnection();

    // Load live public Firestore records (falling back to clearly labelled demo data where empty)
    Promise.all([
      loadPublicMerchantProducts(),
      loadCommunityReports(),
      loadShopParkingConfigs(),
      loadShopPrices(),
      loadSupplierProfiles(),
    ]).then(([liveProducts, liveReports, liveParking, liveShopPrices, liveSuppliers]) => {
      if (!active) return;
      if (liveSuppliers.length > 0) {
        setRegisteredSuppliers((prev) => {
          const liveIds = new Set(liveSuppliers.map((s) => s.id));
          return [...liveSuppliers, ...prev.filter((s) => !liveIds.has(s.id))];
        });
      }
      if (liveShopPrices.length > 0) {
        setShopPrices(liveShopPrices);
      }
      if (liveProducts.length > 0) {
        setMerchantProducts((prev) => {
          const liveIds = new Set(liveProducts.map((p) => p.id));
          return [...liveProducts, ...prev.filter((p) => !liveIds.has(p.id))];
        });
      }
      if (liveReports.length > 0) {
        setCommunityReportsList((prev) => {
          const liveIds = new Set(liveReports.map((r) => r.id));
          return [...liveReports, ...prev.filter((r) => !liveIds.has(r.id))];
        });
      }
      if (Object.keys(liveParking).length > 0) {
        setStoreParkingOverrides((prev) => {
          const merged = { ...prev };
          for (const [shopName, cfg] of Object.entries(liveParking)) {
            merged[shopName] = {
              ...(merged[shopName] || {}),
              totalSpots: cfg.totalSpots,
              parkingType: cfg.parkingType,
            };
          }
          return merged;
        });
      }
    });

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);
      if (user) {
        const firstName = (user.displayName || 'Shopper').split(' ')[0];
        setUserName(firstName);
        setAuthEmail(user.email || 'Signed in with Google');

        const [savedPrefs, savedList] = await Promise.all([
          loadUserPreferences(user.uid),
          loadUserShoppingList(user.uid),
        ]);
        if (!active) return;
        if (savedPrefs) {
          setUserName(savedPrefs.displayName || firstName);
          setOriginLocation(savedPrefs.originLocation);
          setTransportMode(savedPrefs.transportMode);
          setTimeLimit(savedPrefs.timeLimit);
          setUnderBudgetToggle(savedPrefs.underBudgetToggle);
          if (savedPrefs.selectedPriorities.length > 0) {
            setSelectedPriorities(savedPrefs.selectedPriorities);
          }
        }
        if (savedList.length > 0) {
          setGroceryList(savedList);
        }
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const persistCurrentPreferencesIfSignedIn = (
    overrides?: Partial<{
      role: UserRole;
      displayName: string;
      originLocation: string;
      transportMode: TransportMode;
      timeLimit: '20 min' | '45 min' | 'No rush';
      underBudgetToggle: boolean;
      selectedPriorities: string[];
    }>
  ) => {
    if (!firebaseUser) return;
    void saveUserPreferences(firebaseUser.uid, {
      role: overrides?.role ?? role,
      displayName: overrides?.displayName ?? userName,
      originLocation: overrides?.originLocation ?? originLocation,
      transportMode: overrides?.transportMode ?? transportMode,
      timeLimit: overrides?.timeLimit ?? timeLimit,
      underBudgetToggle: overrides?.underBudgetToggle ?? underBudgetToggle,
      selectedPriorities: overrides?.selectedPriorities ?? selectedPriorities,
    });
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      const cred = await signInWithGoogle();
      const firstName = (cred.user.displayName || userName || 'Shopper').split(' ')[0];
      setUserName(firstName);
      setAuthEmail(cred.user.email || 'Google Account');

      await saveUserPreferences(cred.user.uid, {
        role,
        displayName: firstName,
        originLocation,
        transportMode,
        timeLimit,
        underBudgetToggle,
        selectedPriorities,
      });

      if (role === 'merchant') {
        const shopKey = merchantShopName.trim() || "Kamal's Kade";
        await ensureMerchantProfile(cred.user.uid, shopKey);
        await saveShopParkingConfig(
          cred.user.uid,
          shopKey,
          merchantParkingSpots,
          merchantParkingType
        );
        if (authMode === 'signup') {
          const savedSup = await saveSupplierProfile(cred.user.uid, {
            id: myMerchantSupplierId,
            name: shopKey,
            supplierType: merchantSupplierType,
            zone: merchantZone,
            collectionAddress: merchantAddress.trim() || `${merchantZone}, Kandy`,
            collectionNotes: merchantPickupNotes.trim() || undefined,
            location: merchantLocation,
            openingHours: merchantHours.trim() || '7:00 AM - 8:00 PM',
            acceptsCard: merchantAcceptsCard,
            parkingSpots: merchantParkingSpots,
            parkingType: merchantParkingType,
          });
          if (savedSup) {
            setMyMerchantSupplierId(savedSup.id);
            setRegisteredSuppliers((prev) => [
              savedSup,
              ...prev.filter((s) => s.id !== savedSup.id),
            ]);
          }
        }
        navigateToMerchantTab('dashboard');
      } else {
        navigateToShopperTab('home');
      }
      showToast(`Signed in as ${firstName} · Cloud sync active`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Could not complete Google sign-in. Continuing in Demo Mode.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  // Intelligent multilingual item addition using productMatcher
  const handleAddItem = (nameWithUnit: string) => {
    if (!nameWithUnit.trim()) return;
    const clean = nameWithUnit.trim().replace(/^\+\s*/, '');
    const match = matchGroceryInput(clean, undefined, undefined, merchantProducts);
    const newItem = buildGroceryItemFromMatch(clean, match, 'manual');

    setGroceryList((prev) => [...prev, newItem]);
    setListInputText('');

    if (firebaseUser) {
      void upsertShoppingListItem(firebaseUser.uid, newItem);
    }

    if (newItem.needsConfirmation) {
      showToast(`Added "${newItem.name}" — tap Edit Match to verify catalog match.`);
    } else {
      showToast(`Matched & added "${newItem.name}" (${newItem.quantity} ${newItem.unit})`);
    }
  };

  const handleAddConfirmedScannerItems = (items: GroceryItem[]) => {
    if (items.length === 0) return;
    setGroceryList((prev) => [...prev, ...items]);
    if (firebaseUser) {
      items.forEach((it) => {
        void upsertShoppingListItem(firebaseUser.uid, it);
      });
    }
    showToast(`Added ${items.length} confirmed item${items.length === 1 ? '' : 's'} to your list!`);
  };

  const handleRemoveItem = (id: string) => {
    setGroceryList((prev) => prev.filter((i) => i.id !== id));
    if (firebaseUser) {
      void deleteShoppingListItem(firebaseUser.uid, id);
    }
  };

  const handleResetDemo = () => {
    setGroceryList(INITIAL_GROCERY_LIST);
    setMerchantProducts(INITIAL_MERCHANT_PRODUCTS);
    setClearanceItems(INITIAL_CLEARANCE_ITEMS);
    showToast('Reset demo state to initial showcase values!');
  };

  // Switch tabs & screens helper
  const navigateToShopperTab = (tab: ShopperTab) => {
    setShopperTab(tab);
    if (tab === 'home') setCurrentScreen('shopper_home');
    else if (tab === 'clearance') setCurrentScreen('shopper_clearance');
    else if (tab === 'list') setCurrentScreen('shopper_list_entry');
    else if (tab === 'basket') setCurrentScreen('shopper_basket');
    else if (tab === 'profile') setCurrentScreen('shopper_profile');
  };

  const navigateToMerchantTab = (tab: MerchantTab) => {
    setMerchantTab(tab);
    if (tab === 'dashboard') setCurrentScreen('merchant_dashboard');
    else if (tab === 'prices') setCurrentScreen('merchant_prices');
    else if (tab === 'stock') setCurrentScreen('merchant_stock');
    else if (tab === 'insights') setCurrentScreen('merchant_insights');
  };

  // Dynamic Recommendation & Sustainability Calculations across the live shopping list
  const liveEngineResult = useMemo(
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

  // Dynamic per-item pricing calculations for Price Comparison screen
  const currentItemToCompare = groceryList[selectedComparisonIndex] ||
    groceryList[0] || {
      id: 'sample',
      name: 'Fresh Coconut (Medium)',
      category: 'Fresh Produce',
      quantity: 2,
      unit: 'pcs',
      icon: '🥥',
    };

  const vendorRates: VendorPrice[] = useMemo(
    () =>
      getVendorPricesForItem(
        currentItemToCompare,
        originLocation,
        merchantProducts,
        shopPrices,
        discoveredShops,
        routeMatrix,
        registeredSuppliers
      ),
    [
      currentItemToCompare,
      originLocation,
      merchantProducts,
      shopPrices,
      discoveredShops,
      routeMatrix,
      registeredSuppliers,
    ]
  );

  const handleSaveSupplierProfile = async (
    draft: Omit<
      SupplierProfile,
      'id' | 'ownerUid' | 'verifiedSupplier' | 'source' | 'updatedAtLabel'
    > & { id?: string }
  ) => {
    let savedProfile: SupplierProfile | null = null;
    if (firebaseUser) {
      savedProfile = await saveSupplierProfile(firebaseUser.uid, draft);
    }

    const finalProfile: SupplierProfile = savedProfile || {
      id: draft.id || `local_sup_${Date.now()}`,
      name: draft.name,
      supplierType: draft.supplierType,
      zone: draft.zone,
      collectionAddress: draft.collectionAddress,
      collectionNotes: draft.collectionNotes,
      location: draft.location,
      openingHours: draft.openingHours,
      acceptsCard: draft.acceptsCard,
      parkingSpots: draft.parkingSpots,
      parkingType: draft.parkingType,
      verifiedSupplier: false,
      source: 'supplier_registered',
      updatedAtIso: new Date().toISOString(),
      updatedAtLabel: firebaseUser ? 'Just now' : 'Saved locally (Demo)',
    };

    const nextSuppliers = [
      finalProfile,
      ...registeredSuppliers.filter((s) => s.id !== finalProfile.id),
    ];
    setRegisteredSuppliers(nextSuppliers);

    setStoreParkingOverrides((prev) => ({
      ...prev,
      [finalProfile.name]: {
        ...(prev[finalProfile.name] || {}),
        totalSpots: finalProfile.parkingSpots,
        parkingType: finalProfile.parkingType,
      },
    }));

    if (role === 'merchant') {
      setMyMerchantSupplierId(finalProfile.id);
      setMerchantShopName(finalProfile.name);
      setMerchantSupplierType(finalProfile.supplierType);
      setMerchantZone(finalProfile.zone);
      setMerchantAddress(finalProfile.collectionAddress);
      setMerchantPickupNotes(finalProfile.collectionNotes || '');
      setMerchantHours(finalProfile.openingHours);
      setMerchantAcceptsCard(finalProfile.acceptsCard);
      setMerchantLocation(finalProfile.location);
      setMerchantParkingSpots(finalProfile.parkingSpots);
      setMerchantParkingType(finalProfile.parkingType);
    }

    setEditingSupplier(null);
    setIsSupplierModalOpen(false);
    showToast(
      savedProfile
        ? `${finalProfile.name} (${formatSupplierTypeLabel(finalProfile.supplierType)}) saved to Firestore!`
        : `${finalProfile.name} updated & visible on the Kandy shopper map!`
    );
    void loadLiveKandyShopsAndRoutes(originLocation, transportMode, true, nextSuppliers);
  };

  const handleConfirmCsvPriceImport = async (rows: ParsedCsvPriceRow[]) => {
    const nowIso = new Date().toISOString();
    const newRecords: ShopPriceRecord[] = rows.map((r, idx) => ({
      id: `${r.shopId}__${r.catalogId}`,
      shopId: r.shopId,
      placeId: r.placeId,
      shopLabel: r.shopLabel,
      catalogId: r.catalogId,
      productName: r.canonicalName,
      packagePriceLkr: r.packagePriceLkr,
      packageSizeValue: r.packageSizeValue,
      packageSizeUnit: r.packageSizeUnit,
      pricePerBaseUnit: r.pricePerBaseUnit,
      basePriceUnit: r.basePriceUnit,
      stockStatus: r.stockStatus,
      source: r.source,
      submittedByUid: firebaseUser?.uid || `local-csv-${idx}`,
      userConfirmed: true,
      updatedAtIso: nowIso,
      updatedAtLabel: 'Just now',
    }));

    setShopPrices((prev) => {
      const incomingIds = new Set(newRecords.map((x) => x.id));
      return [...newRecords, ...prev.filter((p) => !incomingIds.has(p.id))];
    });

    if (firebaseUser) {
      if (role === 'merchant') {
        await ensureMerchantProfile(firebaseUser.uid, merchantShopName);
      }
      for (const rec of newRecords) {
        await saveShopPriceRecord(firebaseUser.uid, {
          shopId: rec.shopId,
          placeId: rec.placeId,
          shopLabel: rec.shopLabel,
          catalogId: rec.catalogId,
          productName: rec.productName,
          packagePriceLkr: rec.packagePriceLkr,
          packageSizeValue: rec.packageSizeValue,
          packageSizeUnit: rec.packageSizeUnit,
          pricePerBaseUnit: rec.pricePerBaseUnit,
          basePriceUnit: rec.basePriceUnit,
          stockStatus: rec.stockStatus,
          source: rec.source,
          userConfirmed: true,
        });
      }
      showToast(`Imported & synced ${newRecords.length} CSV prices to Firestore!`);
    } else {
      showToast(`Imported ${newRecords.length} CSV prices locally (sign in to persist to Firestore).`);
    }
  };

  const handleConfirmReceiptPriceSubmission = async (payload: {
    shopId: string;
    placeId?: string;
    shopLabel: string;
    receiptDate?: string;
    rows: ConfirmedReceiptPriceRow[];
  }) => {
    const nowIso = new Date().toISOString();
    const newRecords: ShopPriceRecord[] = payload.rows.map((r) => ({
      id: `${r.shopId}__${r.catalogId}`,
      shopId: r.shopId,
      placeId: r.placeId,
      shopLabel: r.shopLabel,
      catalogId: r.catalogId,
      productName: r.productName,
      packagePriceLkr: r.packagePriceLkr,
      packageSizeValue: r.packageSizeValue,
      packageSizeUnit: r.packageSizeUnit,
      pricePerBaseUnit: r.pricePerBaseUnit,
      basePriceUnit: r.basePriceUnit,
      stockStatus: r.stockStatus,
      source: 'community_reported',
      submittedByUid: firebaseUser?.uid || 'local-receipt',
      userConfirmed: true,
      updatedAtIso: nowIso,
      updatedAtLabel: 'Just now',
    }));

    setShopPrices((prev) => {
      const incomingIds = new Set(newRecords.map((x) => x.id));
      return [...newRecords, ...prev.filter((p) => !incomingIds.has(p.id))];
    });

    if (firebaseUser) {
      for (const rec of newRecords) {
        await saveShopPriceRecord(firebaseUser.uid, {
          shopId: rec.shopId,
          placeId: rec.placeId,
          shopLabel: rec.shopLabel,
          catalogId: rec.catalogId,
          productName: rec.productName,
          packagePriceLkr: rec.packagePriceLkr,
          packageSizeValue: rec.packageSizeValue,
          packageSizeUnit: rec.packageSizeUnit,
          pricePerBaseUnit: rec.pricePerBaseUnit,
          basePriceUnit: rec.basePriceUnit,
          stockStatus: rec.stockStatus,
          source: 'community_reported',
          userConfirmed: true,
        });
      }
      await recordReceiptSubmissionAudit(firebaseUser.uid, {
        shopId: payload.shopId,
        placeId: payload.placeId,
        shopLabel: payload.shopLabel,
        itemCount: newRecords.length,
        receiptDate: payload.receiptDate,
      });
      showToast(`Confirmed & published ${newRecords.length} receipt prices to Firestore!`);
    } else {
      showToast(`Confirmed ${newRecords.length} receipt prices locally (sign in to publish to Firestore).`);
    }
  };

  // Dynamic basket metrics derived from actual calculated Cheapest vs highest single-store plan
  const cheapestPlan = liveEngineResult.plans.cheapest;
  const bestValuePlan = liveEngineResult.plans.bestValue;
  const totalOptimizedPrice = cheapestPlan.netBasketLkr;
  const highestSingleStorePrice = Math.max(
    ...liveEngineResult.allStoreEvaluations.map((e) => e.netBasketLkr),
    totalOptimizedPrice
  );
  const totalSupermarketPrice = highestSingleStorePrice;
  const calculatedSavings = Math.max(0, totalSupermarketPrice - totalOptimizedPrice);
  const savingsPercent =
    totalSupermarketPrice > 0
      ? Math.round((calculatedSavings / totalSupermarketPrice) * 100)
      : 0;

  // Merchant stock & price updates with Firestore persistence
  const handleToggleStockStatus = (id: string, status: 'in_stock' | 'low_stock' | 'out_of_stock') => {
    const existing = merchantProducts.find((p) => p.id === id);
    const updatedProduct: MerchantProduct | null = existing
      ? {
          ...existing,
          stockStatus: status,
          stockCount: status === 'out_of_stock' ? 0 : Math.max(1, existing.stockCount),
          lastUpdated: 'Just now',
          source: 'merchant_verified',
          updatedAtIso: new Date().toISOString(),
        }
      : null;

    setMerchantProducts((prev) =>
      prev.map((p) => (p.id === id && updatedProduct ? updatedProduct : p))
    );

    if (firebaseUser && updatedProduct) {
      void saveMerchantProductToFirestore(firebaseUser.uid, merchantShopName, updatedProduct);
      void recordStockReportLog(firebaseUser.uid, merchantShopName, updatedProduct);
      showToast('Stock status synced to Firestore!');
    } else {
      showToast('Stock updated locally (sign in with Google to sync live).');
    }
  };

  const handleAdjustStockQty = (id: string, delta: number) => {
    let changed: MerchantProduct | null = null;
    setMerchantProducts((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          const newQty = Math.max(0, p.stockCount + delta);
          const newStatus = newQty > 10 ? 'in_stock' : newQty > 0 ? 'low_stock' : 'out_of_stock';
          changed = {
            ...p,
            stockCount: newQty,
            stockStatus: newStatus,
            lastUpdated: 'Just now',
            source: 'merchant_verified',
            updatedAtIso: new Date().toISOString(),
          };
          return changed;
        }
        return p;
      })
    );
    if (firebaseUser && changed) {
      void saveMerchantProductToFirestore(firebaseUser.uid, merchantShopName, changed);
    }
  };

  const handleSaveInlinePrice = (id: string) => {
    if (tempPriceValue > 0) {
      const existing = merchantProducts.find((p) => p.id === id);
      const previousPrice = existing?.price ?? 0;
      const updatedProduct: MerchantProduct | null = existing
        ? {
            ...existing,
            price: tempPriceValue,
            lastUpdated: 'Today, Just now',
            needsUpdate: false,
            source: 'merchant_verified',
            updatedAtIso: new Date().toISOString(),
          }
        : null;

      setMerchantProducts((prev) =>
        prev.map((p) => (p.id === id && updatedProduct ? updatedProduct : p))
      );

      if (firebaseUser && updatedProduct) {
        void saveMerchantProductToFirestore(firebaseUser.uid, merchantShopName, updatedProduct);
        void recordPriceUpdateLog(
          firebaseUser.uid,
          merchantShopName,
          updatedProduct,
          previousPrice,
          tempPriceValue
        );
        showToast('Daily retail price synced to Firestore & live recommendations!');
      } else {
        showToast('Price updated in recommendations (sign in with Google to persist to cloud).');
      }
    }
    setEditingPriceId(null);
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col items-center justify-start text-stone-900 font-sans antialiased select-none">
      {/* Container simulating high-fidelity mobile app */}
      <div ref={appContainerRef} className="w-full max-w-md min-h-screen bg-[#FAF9F5] shadow-2xl relative flex flex-col overflow-hidden border-x border-stone-200">
        {/* Google Maps Platform Quota Exceeded Sticky Banner (Demo Key Safeguard) */}
        {gmpQuotaExceeded && (
          <div
            role="alert"
            className="sticky top-0 z-50 bg-amber-100 border-b border-amber-300 text-amber-950 px-3 py-2 text-[11px] leading-snug flex items-start justify-between gap-2"
          >
            <span>
              Google Maps API quota exceeded. Some features may be unavailable. See{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-bold text-amber-950"
              >
                Quota Exceeded Errors
              </a>{' '}
              to configure your own key.
            </span>
            <button
              type="button"
              onClick={() => setGmpQuotaExceeded(false)}
              className="text-amber-800 hover:text-amber-950 shrink-0"
              aria-label="Dismiss quota notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Toast alert banner */}
        {toastMessage && (
          <div className="absolute top-3 left-4 right-4 z-50 flex items-center justify-between rounded-xl bg-stone-900/95 px-4 py-2.5 text-xs text-white shadow-xl backdrop-blur-xs transition-all animate-in fade-in slide-in-from-top-2">
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              {toastMessage}
            </span>
            <button onClick={() => setToastMessage(null)} className="text-stone-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* 1. SPLASH SCREEN (Harmonized with Screenshot) */}
        {currentScreen === 'splash' && (
          <div className="flex flex-col items-center justify-between min-h-screen p-6 text-center bg-[#F7F3ED]">
            <div className="w-full pt-4 flex justify-end">
              <button
                onClick={() => {
                  setRole('shopper');
                  setCurrentScreen('shopper_home');
                }}
                className="text-[11px] font-semibold text-stone-400 hover:text-stone-600 px-2.5 py-1 rounded-full hover:bg-stone-200/50 transition"
              >
                Quick Demo Skip →
              </button>
            </div>

            <div className="flex flex-col items-center max-w-xs my-auto">
              {/* Squircle App Icon Container (Harmonized with Screenshot) */}
              <div className="relative p-3 rounded-[38px] bg-white/75 shadow-xl shadow-stone-900/5 border border-[#EBE3D5] mb-2 backdrop-blur-xs">
                <div className="h-38 w-38 sm:h-42 sm:w-42 rounded-[28px] bg-[#FAF1DF] border border-[#EADBBA] shadow-inner flex items-center justify-center p-2">
                  <GroceryBagLogo size={124} />
                </div>
              </div>

              {/* Sri Lanka Pill */}
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5EB] px-3.5 py-1.5 text-xs font-bold text-stone-800 mt-6 border border-[#EADBBD] shadow-2xs">
                <span>🇱🇰</span>
                <span>{t.sinhalaSubtitle === 'සතියේ කඩේ' ? 'ශ්‍රී ලංකා Hyperlocal Market' : 'Sri Lanka Hyperlocal Market'}</span>
              </div>

              {/* Title & Sinhala Typography in Warm Brick-Red & Golden Ochre */}
              <h1 className="text-4xl font-extrabold tracking-tight text-[#8B3A2B] mt-4 font-serif">
                {t.appTitle}
              </h1>
              <p className="text-2xl font-bold text-[#C88A22] mt-1">
                {t.sinhalaSubtitle}
              </p>

              <h2 className="text-base sm:text-lg font-bold text-stone-700 mt-6">
                {t.tagline}
              </h2>
              <p className="text-xs sm:text-sm text-stone-500 mt-2 px-1 leading-relaxed">
                {t.splashDesc}
              </p>
            </div>

            {/* Bottom CTA Button */}
            <div className="w-full max-w-sm pb-8 px-2">
              <button
                onClick={() => setCurrentScreen('role_select')}
                className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-4 text-base font-bold text-white shadow-xl shadow-orange-950/20 active:scale-[0.98] transition"
              >
                {t.exploreToday}
              </button>
            </div>
          </div>
        )}

        {/* 2. ROLE SELECTION SCREEN ("Welcome to Sathiye Kade") */}
        {currentScreen === 'role_select' && (
          <div className="flex flex-col justify-between min-h-screen p-6 bg-[#F7F3ED]">
            <div className="pt-2">
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => setCurrentScreen('splash')}
                  className="h-9 w-9 rounded-full bg-white/80 border border-stone-200 shadow-2xs flex items-center justify-center text-stone-600 hover:bg-white hover:text-stone-900 transition"
                  title="Back to start screen"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                  Step 1 of 2
                </span>
                <div className="w-9" />
              </div>

              <div className="text-center mb-7">
                <h1 className="text-2xl font-extrabold text-stone-900">{t.welcome}</h1>
                <p className="text-xs text-stone-500 mt-1 max-w-xs mx-auto">
                  {t.chooseRole}
                </p>
                <span className="inline-block mt-2.5 text-[11px] font-medium text-[#C85200] bg-orange-50 border border-orange-200/60 rounded-full px-3 py-0.5">
                  💡 Double-tap any role card to enter directly
                </span>
              </div>

              {/* Roles */}
              <div className="space-y-4">
                {/* Shopper Card with Double-Click & Double-Tap Shortcut */}
                <div
                  onClick={() => handleRoleCardClick('shopper')}
                  onDoubleClick={() => handleRoleCardDoubleClick('shopper')}
                  className={`relative p-5 rounded-2xl border-2 transition cursor-pointer select-none active:scale-[0.99] ${
                    role === 'shopper'
                      ? 'border-[#C85200] bg-white shadow-md ring-2 ring-orange-500/15'
                      : 'border-stone-200 bg-white/70 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className="h-12 w-12 rounded-xl bg-orange-50 flex items-center justify-center text-2xl shrink-0 border border-orange-100">
                      🛒
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-stone-900 text-base">{t.shopperTitle}</h3>
                        <span className="rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5">
                          Active
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                        {t.shopperDesc}
                      </p>
                      <p className="text-[10px] text-stone-400 mt-2 font-medium flex items-center gap-1">
                        <span>⚡</span>
                        <span>Double-click to open Shopper Login</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Merchant Card with Double-Click & Double-Tap Shortcut */}
                <div
                  onClick={() => handleRoleCardClick('merchant')}
                  onDoubleClick={() => handleRoleCardDoubleClick('merchant')}
                  className={`relative p-5 rounded-2xl border-2 transition cursor-pointer select-none active:scale-[0.99] ${
                    role === 'merchant'
                      ? 'border-[#C85200] bg-white shadow-md ring-2 ring-orange-500/15'
                      : 'border-stone-200 bg-white/70 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className="h-12 w-12 rounded-xl bg-amber-50 flex items-center justify-center text-2xl shrink-0 border border-amber-100">
                      🏪
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-stone-900 text-base">{t.merchantTitle}</h3>
                        <span className="rounded bg-amber-100 text-amber-800 text-[11px] font-bold px-2 py-0.5">
                          Partner
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                        {t.merchantDesc}
                      </p>
                      <p className="text-[10px] text-stone-400 mt-2 font-medium flex items-center gap-1">
                        <span>⚡</span>
                        <span>Double-click to open Merchant Login</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="space-y-3 pb-8">
              <button
                onClick={() => {
                  setAuthMode('login');
                  setCurrentScreen('login');
                }}
                className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-4 text-base font-bold text-white shadow-lg shadow-orange-900/15 transition active:scale-[0.98]"
              >
                {role === 'shopper' ? t.continueShopper : t.continueMerchant}
              </button>
              <button
                onClick={() => {
                  setAuthMode('signup');
                  setCurrentScreen('signup');
                }}
                className="w-full rounded-2xl bg-white border border-stone-300 hover:bg-stone-50 py-3 text-xs font-bold text-stone-800 transition active:scale-[0.98]"
              >
                New to Sathiye Kade? Create {role === 'shopper' ? 'Customer' : 'Shop Owner'} Account
              </button>
              <button
                onClick={() => {
                  if (role === 'shopper') {
                    navigateToShopperTab('home');
                  } else {
                    navigateToMerchantTab('dashboard');
                  }
                }}
                className="w-full text-xs font-semibold text-stone-500 hover:text-stone-800 py-1"
              >
                Skip Login (Enter as Demo {role === 'shopper' ? 'Kasun' : merchantShopName})
              </button>
            </div>
          </div>
        )}

        {/* 3. LOGIN & SIGNUP SCREEN (Screenshot 4) */}
        {(currentScreen === 'login' || currentScreen === 'signup') && (
          <div className="flex-1 flex flex-col justify-between min-h-screen p-6 bg-[#FDFBF7] overflow-y-auto">
            <div className="pt-2">
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => setCurrentScreen('role_select')}
                  className="h-10 w-10 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-600 shadow-xs"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                  {role === 'shopper' ? 'Customer Account' : 'Seller / Supplier Account'}
                </span>
                <div className="w-10" />
              </div>

              <div className="flex flex-col items-center text-center mt-1 mb-6">
                <div className="h-14 w-14 rounded-2xl bg-rose-50/80 border border-rose-100 flex items-center justify-center text-2xl mb-3 shadow-xs">
                  {role === 'shopper' ? '🛍️' : '🏪'}
                </div>
                <h1 className="text-2xl font-extrabold text-stone-900">
                  {authMode === 'login' ? t.welcomeBack : t.createAccount}
                </h1>
                <p className="text-xs text-stone-500 mt-1 max-w-xs">
                  {role === 'shopper'
                    ? authMode === 'signup'
                      ? 'Set your shopping priorities once for smarter Kandy recommendations'
                      : t.signInDesc
                    : authMode === 'signup'
                    ? 'Register your supermarket, kade, farm, or home garden pickup spot once'
                    : 'Broadcast wholesale & neighborhood retail rates to 1,200+ local buyers'}
                </p>
              </div>

              {/* Form */}
              <div className="space-y-4 max-w-sm mx-auto">
                {/* SELLER TYPE PICKER DURING REGISTRATION */}
                {authMode === 'signup' && role === 'merchant' && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      What kind of seller are you?
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          {
                            id: 'supermarket' as SupplierType,
                            label: 'Supermarket',
                            sub: 'Full grocery store',
                            emoji: '🛒',
                            hours: '8:00 AM - 9:30 PM',
                            card: true,
                            spots: 25,
                            parking: 'covered' as ParkingType,
                          },
                          {
                            id: 'kade' as SupplierType,
                            label: 'Neighborhood Kade',
                            sub: 'Local grocery shop',
                            emoji: '🏪',
                            hours: '6:30 AM - 8:30 PM',
                            card: false,
                            spots: 6,
                            parking: 'open-air' as ParkingType,
                          },
                          {
                            id: 'farmer' as SupplierType,
                            label: 'Local Farmer',
                            sub: 'Direct farm harvest',
                            emoji: '🚜',
                            hours: '6:00 AM - 12:30 PM',
                            card: false,
                            spots: 4,
                            parking: 'open-air' as ParkingType,
                          },
                          {
                            id: 'home_gardener' as SupplierType,
                            label: 'Home Gardener',
                            sub: 'Backyard fresh surplus',
                            emoji: '🌱',
                            hours: '4:00 PM - 7:00 PM',
                            card: false,
                            spots: 2,
                            parking: 'street' as ParkingType,
                          },
                        ] as const
                      ).map((opt) => {
                        const isSelected = merchantSupplierType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setMerchantSupplierType(opt.id);
                              setMerchantHours(opt.hours);
                              setMerchantAcceptsCard(opt.card);
                              setMerchantParkingSpots(opt.spots);
                              setMerchantParkingType(opt.parking);
                            }}
                            className={`text-left rounded-xl border p-2.5 transition active:scale-[0.98] ${
                              isSelected
                                ? 'bg-[#FFF4EB] border-[#C85200] ring-1 ring-[#C85200]'
                                : 'bg-white border-stone-200 hover:border-stone-300'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm">{opt.emoji}</span>
                              <span className="text-[11px] font-extrabold text-stone-900">
                                {opt.label}
                              </span>
                            </div>
                            <p className="text-[10px] text-stone-500 mt-0.5">{opt.sub}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {authMode === 'signup' && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      {role === 'shopper'
                        ? 'Full Name'
                        : merchantSupplierType === 'farmer'
                        ? 'Farm / Producer Name'
                        : merchantSupplierType === 'home_gardener'
                        ? 'Home Garden Name'
                        : 'Shop / Store Name'}
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                        {role === 'shopper' ? <User className="h-4 w-4" /> : <Store className="h-4 w-4" />}
                      </div>
                      <input
                        type="text"
                        value={role === 'shopper' ? userName : merchantShopName}
                        onChange={(e) =>
                          role === 'shopper'
                            ? setUserName(e.target.value)
                            : setMerchantShopName(e.target.value)
                        }
                        className="w-full rounded-xl border border-stone-300 bg-white py-3 pl-10 pr-3 text-xs focus:border-[#C85200] focus:outline-none shadow-2xs"
                        placeholder={
                          role === 'shopper'
                            ? 'Kasun Perera'
                            : merchantSupplierType === 'farmer'
                            ? 'e.g., Hanthana Hilltop Vegetable Farm'
                            : merchantSupplierType === 'home_gardener'
                            ? "e.g., Nimali's Home Garden"
                            : "Kamal's Kade"
                        }
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">{t.emailOrPhone}</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-amber-700">
                      <Phone className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white py-3 pl-10 pr-3 text-xs focus:border-[#C85200] focus:outline-none shadow-2xs text-stone-800"
                      placeholder="kasun.p@gmail.com or 077..."
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">{t.password}</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-amber-700">
                      <Lock className="h-4 w-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white py-3 pl-10 pr-10 text-xs focus:border-[#C85200] focus:outline-none shadow-2xs text-stone-800"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* CUSTOMER REGISTRATION PREFERENCES */}
                {authMode === 'signup' && role === 'shopper' && (
                  <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-extrabold text-stone-900">
                          Your shopping preferences
                        </h3>
                        <span className="text-[10px] font-bold text-[#C85200]">
                          {selectedPriorities.length} selected
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        Pick what matters most (time, saving money, parking, freshness, etc.).
                      </p>

                      <div className="grid grid-cols-2 gap-2 mt-2.5">
                        {PRIORITY_OPTIONS.map((opt) => {
                          const isSelected = selectedPriorities.includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleTogglePriority(opt.id)}
                              className={`min-h-[44px] flex items-center gap-2 p-2.5 rounded-xl border text-left transition active:scale-[0.98] ${
                                isSelected
                                  ? 'bg-[#FFF4EB] border-[#C85200] text-stone-900'
                                  : 'bg-stone-50/60 border-stone-200 text-stone-700 hover:border-stone-300'
                              }`}
                            >
                              <div
                                className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'bg-[#C85200] text-white'
                                    : 'bg-white border border-stone-200 text-stone-500'
                                }`}
                              >
                                {opt.icon}
                              </div>
                              <div className="min-w-0">
                                <p className="text-[11px] font-extrabold leading-tight truncate">
                                  {opt.title}
                                </p>
                                <p className="text-[9px] text-stone-500 truncate">{opt.label}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Usual Time Budget */}
                    <div className="pt-2 border-t border-stone-100">
                      <label className="block text-[11px] font-bold text-stone-700 mb-1.5">
                        Usual shopping time available
                      </label>
                      <div className="grid grid-cols-3 gap-1.5 p-1 bg-stone-100 rounded-xl">
                        {(['20 min', '45 min', 'No rush'] as const).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setTimeLimit(opt)}
                            className={`min-h-[36px] text-[11px] font-bold rounded-lg transition ${
                              timeLimit === opt
                                ? 'bg-white text-[#C85200] shadow-xs'
                                : 'text-stone-600 hover:text-stone-900'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Usual Travel Mode */}
                    <div className="pt-2 border-t border-stone-100">
                      <label className="block text-[11px] font-bold text-stone-700 mb-1.5">
                        How do you usually travel?
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'car', label: 'Car (Parking)' },
                            { id: 'tuktuk', label: 'Three-wheeler' },
                            { id: 'walk', label: 'Walk / Bus' },
                          ] as const
                        ).map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => {
                              setTransportMode(mode.id);
                              if (mode.id === 'car' && !selectedPriorities.includes('parking')) {
                                setSelectedPriorities((prev) => [...prev, 'parking']);
                              }
                            }}
                            className={`min-h-[40px] px-2 py-1.5 rounded-xl border text-[11px] font-bold transition ${
                              transportMode === mode.id
                                ? 'bg-[#FFF4EB] border-[#C85200] text-[#C85200]'
                                : 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Preferred Neighborhood Zone & Budget */}
                    <div className="pt-2 border-t border-stone-100 space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 mb-1">
                          Home / Starting Area in Kandy
                        </label>
                        <select
                          value={originLocation}
                          onChange={(e) => setOriginLocation(e.target.value)}
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 focus:border-[#C85200] focus:outline-none"
                        >
                          <option value="Kandy City Centre">Kandy City Centre</option>
                          <option value="Peradeniya Road">Peradeniya Road</option>
                          <option value="Katugastota">Katugastota</option>
                          <option value="Dalada Veediya">Dalada Veediya</option>
                        </select>
                      </div>

                      <label className="flex items-center justify-between gap-2 cursor-pointer pt-1">
                        <span className="text-[11px] font-bold text-stone-700">
                          Prefer baskets under Rs. 6,000
                        </span>
                        <input
                          type="checkbox"
                          checked={underBudgetToggle}
                          onChange={(e) => setUnderBudgetToggle(e.target.checked)}
                          className="h-4 w-4 accent-[#C85200] rounded"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* SELLER LOCATION & MAP PIN (ONE-TIME SETUP DURING REGISTRATION) */}
                {authMode === 'signup' && role === 'merchant' && (
                  <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3">
                    <div className="flex items-start gap-2.5">
                      <div className="h-8 w-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#143B2A] shrink-0">
                        <MapPin className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-extrabold text-stone-900">
                          Shop / Pickup Location (One-time setup)
                        </h3>
                        <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                          Mark where shoppers come to buy or pick up groceries so we can show your distance &amp; directions on OpenStreetMap.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 mb-1">
                          Area in Kandy
                        </label>
                        <select
                          value={merchantZone}
                          onChange={(e) => {
                            const nextZone = e.target.value;
                            setMerchantZone(nextZone);
                            const presetCoords: Record<string, LatLngPoint> = {
                              ...KANDY_ORIGIN_COORDS,
                              'Ampitiya / Hanthana': { lat: 7.2742, lng: 80.6485 },
                              Tennekumbura: { lat: 7.2835, lng: 80.6624 },
                            };
                            if (presetCoords[nextZone]) {
                              setMerchantLocation(presetCoords[nextZone]);
                            }
                          }}
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 focus:border-[#C85200] focus:outline-none"
                        >
                          <option value="Kandy City Centre">Kandy City Centre</option>
                          <option value="Peradeniya Road">Peradeniya Road</option>
                          <option value="Katugastota">Katugastota</option>
                          <option value="Dalada Veediya">Dalada Veediya</option>
                          <option value="Ampitiya / Hanthana">Ampitiya / Hanthana</option>
                          <option value="Tennekumbura">Tennekumbura</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 mb-1">
                          Address or Landmark
                        </label>
                        <input
                          type="text"
                          value={merchantAddress}
                          onChange={(e) => setMerchantAddress(e.target.value)}
                          placeholder="e.g., Katugastota Road, near bus halt"
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-800 focus:border-[#C85200] focus:outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-bold text-stone-700">
                            Pin on Map (tap to adjust)
                          </label>
                          <span className="text-[10px] font-mono text-stone-400">
                            {merchantLocation.lat.toFixed(4)}, {merchantLocation.lng.toFixed(4)}
                          </span>
                        </div>
                        <OpenStreetMapView
                          center={merchantLocation}
                          zoom={14}
                          interactivePicker
                          pickedLocation={merchantLocation}
                          onPickLocation={(pt) => setMerchantLocation(pt)}
                          heightClass="h-36"
                          caption="Tap map to set your shop or pickup spot"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-bold text-stone-700 mb-1">
                            Opening / Pickup Hours
                          </label>
                          <input
                            type="text"
                            value={merchantHours}
                            onChange={(e) => setMerchantHours(e.target.value)}
                            placeholder="6:30 AM - 8:30 PM"
                            className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs text-stone-800 focus:border-[#C85200] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-stone-700 mb-1">
                            Payment Accepted
                          </label>
                          <button
                            type="button"
                            onClick={() => setMerchantAcceptsCard(!merchantAcceptsCard)}
                            className={`w-full rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                              merchantAcceptsCard
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                : 'bg-stone-50 border-stone-200 text-stone-600'
                            }`}
                          >
                            {merchantAcceptsCard ? 'Card + Cash' : 'Cash Only'}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 mb-1">
                          Pickup Note for Shoppers (optional)
                        </label>
                        <input
                          type="text"
                          value={merchantPickupNotes}
                          onChange={(e) => setMerchantPickupNotes(e.target.value)}
                          placeholder="e.g., Morning harvest pickup at gate, bring cloth bag"
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-800 focus:border-[#C85200] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* SHOP OWNER ONE-TIME PARKING CAPACITY SETUP */}
                {authMode === 'signup' && role === 'merchant' && (
                  <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3.5">
                    <div className="flex items-start gap-2.5">
                      <div className="h-8 w-8 rounded-xl bg-[#FFF4EB] border border-[#C85200]/20 flex items-center justify-center text-[#C85200] shrink-0">
                        <Car className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-extrabold text-stone-900">
                          Available Parking Capacity (One-time setup)
                        </h3>
                        <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                          Enter roughly how many vehicles can park at your shop. You don&apos;t need to update this every few minutes — customers see this alongside live shopper reports.
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">
                        Vehicles that can park (approximate spots)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={merchantParkingSpots}
                          onChange={(e) =>
                            setMerchantParkingSpots(Math.max(0, Number(e.target.value) || 0))
                          }
                          className="w-24 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-bold text-stone-900 focus:border-[#C85200] focus:outline-none tabular-nums"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {[0, 6, 15, 40].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                setMerchantParkingSpots(preset);
                                if (preset === 0) setMerchantParkingType('street');
                                else if (merchantParkingType === 'street') setMerchantParkingType('covered');
                              }}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition ${
                                merchantParkingSpots === preset
                                  ? 'bg-[#FFF4EB] border-[#C85200] text-[#C85200]'
                                  : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                              }`}
                            >
                              {preset === 0 ? 'Street (0)' : `~${preset}`}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1.5">
                        Parking area type
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'covered', label: 'Covered' },
                            { id: 'open-air', label: 'Open lot' },
                            { id: 'basement', label: 'Basement' },
                            { id: 'street', label: 'Street / None' },
                          ] as const
                        ).map((pt) => (
                          <button
                            key={pt.id}
                            type="button"
                            onClick={() => {
                              setMerchantParkingType(pt.id);
                              if (pt.id === 'street') setMerchantParkingSpots(0);
                              else if (merchantParkingSpots === 0) setMerchantParkingSpots(12);
                            }}
                            className={`min-h-[38px] rounded-xl border text-xs font-bold transition ${
                              merchantParkingType === pt.id
                                ? 'bg-[#FFF4EB] border-[#C85200] text-[#C85200]'
                                : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                            }`}
                          >
                            {pt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Live Customer Preview */}
                    <div className="rounded-xl bg-[#FAF9F5] border border-stone-200/80 p-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                        Customer preview
                      </p>
                      <p className="text-xs font-bold text-stone-800 mt-0.5">
                        {merchantParkingSpots > 0 && merchantParkingType !== 'street'
                          ? `Parking: about ${merchantParkingSpots} spots, ${formatParkingTypeLabel(
                              merchantParkingType
                            )}.`
                          : 'Parking: street / roadside only (no shop lot).'}
                      </p>
                    </div>
                  </div>
                )}

                <div className="pt-2 space-y-2.5">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleSignIn}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 py-3.5 text-sm font-bold text-white shadow-md transition active:scale-[0.98]"
                  >
                    <Cloud className="h-4 w-4 text-amber-300" />
                    <span>
                      {authBusy ? 'Connecting Google...' : 'Continue with Google (Firestore Sync)'}
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      if (role === 'shopper') {
                        persistCurrentPreferencesIfSignedIn();
                        navigateToShopperTab('home');
                        showToast(
                          authMode === 'signup'
                            ? `Welcome ${userName}! Preferences saved (Demo Mode).`
                            : `Entered as ${userName} (Demo Mode)`
                        );
                      } else {
                        const shopKey = merchantShopName.trim() || "Kamal's Kade";
                        if (authMode === 'signup') {
                          const newOwnProfile: SupplierProfile = {
                            id: myMerchantSupplierId,
                            name: shopKey,
                            supplierType: merchantSupplierType,
                            zone: merchantZone,
                            collectionAddress: merchantAddress.trim() || `${merchantZone}, Kandy`,
                            collectionNotes: merchantPickupNotes.trim() || undefined,
                            location: merchantLocation,
                            openingHours: merchantHours.trim() || '7:00 AM - 8:00 PM',
                            acceptsCard: merchantAcceptsCard,
                            parkingSpots: merchantParkingSpots,
                            parkingType: merchantParkingType,
                            verifiedSupplier: false,
                            source: 'supplier_registered',
                            updatedAtIso: new Date().toISOString(),
                            updatedAtLabel: 'Just registered (Demo)',
                          };
                          setRegisteredSuppliers((prev) => [
                            newOwnProfile,
                            ...prev.filter((s) => s.id !== newOwnProfile.id),
                          ]);
                          setStoreParkingOverrides((prev) => ({
                            ...prev,
                            [shopKey]: {
                              totalSpots: merchantParkingSpots,
                              parkingType: merchantParkingType,
                              recentReport: prev[shopKey]?.recentReport,
                              prediction: prev[shopKey]?.prediction || {
                                hasEnoughAccurateReports: true,
                                reportCount: 18,
                                accuracyPercent: 86,
                                usualLevelAtThisTime: merchantParkingSpots >= 20 ? 'Easy' : 'Limited',
                              },
                            },
                            "Kamal's Kade": {
                              totalSpots: merchantParkingSpots,
                              parkingType: merchantParkingType,
                              recentReport: prev["Kamal's Kade"]?.recentReport,
                              prediction: prev["Kamal's Kade"]?.prediction,
                            },
                          }));
                        }
                        navigateToMerchantTab('dashboard');
                        showToast(
                          authMode === 'signup'
                            ? `Registered ${shopKey} (${formatSupplierTypeLabel(merchantSupplierType)}) on the Kandy map!`
                            : `Entered as ${shopKey} (Demo Mode)`
                        );
                      }
                    }}
                    className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-900/15 transition active:scale-[0.98]"
                  >
                    {authMode === 'login' ? `${t.logIn} (Demo Mode)` : `${t.signUp} (Demo Mode)`}
                  </button>
                </div>
              </div>
            </div>

            {/* Auth Toggle */}
            <div className="text-center pt-6 pb-8">
              <button
                onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
                className="text-xs text-stone-600 hover:text-stone-900 py-2"
              >
                {authMode === 'login' ? (
                  <>
                    {t.noAccount} <span className="font-bold text-[#C85200]">{t.createAccount}</span>
                  </>
                ) : (
                  <>
                    {t.haveAccount} <span className="font-bold text-[#C85200]">{t.logIn}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* 4. SHOPPER HOME SCREEN (Screenshot 5) */}
        {currentScreen === 'shopper_home' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-24">
            {/* Top User Header */}
            <div className="p-4 bg-white border-b border-stone-200/60 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#C85200] text-white font-bold text-sm flex items-center justify-center shadow-xs">
                  SK
                </div>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                    {t.marketZone}
                  </p>
                  <h2 className="text-base font-extrabold text-stone-900">
                    {language === 'en' ? `Good morning, ${userName}` : t.goodMorning}
                  </h2>
                </div>
              </div>

              {/* Market Status Live Badge */}
              <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-800 shadow-2xs">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Kandy Live</span>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Hero Card: "Add Your Grocery List" */}
              <div
                onClick={() => setCurrentScreen('shopper_list_entry')}
                className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#C85200] to-[#E36611] p-5 text-white shadow-lg shadow-orange-950/10 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="h-12 w-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-2xl shrink-0">
                      📝
                    </div>
                    <div>
                      <h3 className="font-extrabold text-lg text-white">{t.addGroceryList}</h3>
                      <p className="text-xs text-orange-100 mt-0.5 leading-snug">
                        {t.addListDesc}
                      </p>
                    </div>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-white text-[#C85200] flex items-center justify-center shrink-0 shadow-md group-hover:translate-x-1 transition-transform">
                    <ArrowRight className="h-5 w-5" />
                  </div>
                </div>
              </div>

              {/* Card 2: "Last basket saved you LKR 180" */}
              <div
                onClick={() => setCurrentScreen('shopper_summary')}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs cursor-pointer hover:border-emerald-300 transition"
              >
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-xl shrink-0 text-emerald-700">
                    💰
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">
                      <span>{t.recentSavings}</span>
                      <span className="text-amber-600 font-bold">⚡ 19% Saved</span>
                    </div>
                    <h4 className="text-sm font-extrabold text-stone-900 mt-0.5">
                      {t.lastBasketSaved}
                    </h4>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      {t.vsSupermarket}
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 3: Today's Trip Optimizer (Kandy City Centre -> Peradeniya Road) */}
              <div
                onClick={() => setCurrentScreen('shopper_preferences')}
                className="rounded-2xl border-2 border-[#C85200]/30 bg-[#FFF4EB] p-4 shadow-xs cursor-pointer hover:border-[#C85200] transition"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="h-11 w-11 rounded-xl bg-[#C85200] flex items-center justify-center text-white shrink-0 shadow-xs">
                      <Sparkles className="h-5 w-5 text-amber-200" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-extrabold text-[#C85200] bg-white px-2 py-0.5 rounded-full border border-[#C85200]/20">
                          SMART ROUTE
                        </span>
                        <span className="text-[10px] text-stone-500 font-medium">5 items ready</span>
                      </div>
                      <h4 className="text-xs font-extrabold text-stone-900 mt-1">
                        Kandy City Centre → Peradeniya Road
                      </h4>
                      <p className="text-[11px] text-stone-600 mt-0.5">
                        Personalize shop by time, crowds &amp; easy parking
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#C85200]/15 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#C85200]">
                    What matters today?
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-xl bg-[#C85200] text-white text-[11px] font-bold px-3 py-1 shadow-xs hover:bg-[#B04700]">
                    <span>Set Priorities</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
              </div>

              {/* Instagram-style horizontal story banner: Fresh Arrivals Today */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-stone-900">{t.freshArrivals}</h3>
                    <span className="rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.2 uppercase tracking-wide">
                      {t.live}
                    </span>
                  </div>
                  <span className="text-[11px] text-stone-400">{t.tapToView}</span>
                </div>

                <div className="flex gap-3 overflow-x-auto pb-2 pt-1 no-scrollbar">
                  {activeStoryList.map((st) => (
                    <div
                      key={st.id}
                      onClick={() => setSelectedStory(st)}
                      className="flex flex-col items-center shrink-0 w-20 cursor-pointer group"
                    >
                      <div
                        className={`relative p-0.5 rounded-full ring-offset-2 group-hover:scale-105 transition-transform bg-white ${
                          st.isGas
                            ? 'ring-2 ring-blue-600 shadow-xs'
                            : st.isFlier
                            ? 'ring-2 ring-amber-500 shadow-xs'
                            : 'ring-2 ring-emerald-500/80'
                        }`}
                      >
                        <div
                          className={`h-14 w-14 rounded-full flex items-center justify-center text-2xl overflow-hidden ${
                            st.isGas
                              ? 'bg-blue-50/90 text-blue-600'
                              : st.isFlier
                              ? 'bg-amber-50/90 text-amber-700'
                              : 'bg-emerald-50/60'
                          }`}
                        >
                          {st.imageUrl ? (
                            <img src={st.imageUrl} alt={st.title} className="h-full w-full object-cover" />
                          ) : (
                            st.icon
                          )}
                        </div>
                        {st.isGas ? (
                          <span
                            className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-white text-[9px] font-extrabold ring-2 ring-white shadow-xs animate-pulse"
                            title="Litro/Laugfs Gas Available"
                          >
                            🔥
                          </span>
                        ) : st.isFlier ? (
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-white text-[9px] font-extrabold ring-2 ring-white shadow-xs">
                            🏷️
                          </span>
                        ) : (
                          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white" />
                        )}
                      </div>
                      <span
                        className={`mt-1.5 text-xs truncate w-full text-center ${
                          st.isGas ? 'font-extrabold text-blue-950' : 'font-semibold text-stone-800'
                        }`}
                      >
                        {st.title}
                      </span>
                      <span className="text-[10px] text-stone-400 truncate w-full text-center">
                        {st.vendor}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Nearby Vendors Section */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-sm font-bold text-stone-900">{t.nearbyVendors}</h3>
                  <span className="text-[11px] text-stone-400">{t.liveCrowd}</span>
                </div>

                <div className="space-y-2.5">
                  {/* Vendor 1 */}
                  {(() => {
                    const p1 = formatStoreParking(
                      getStoreParkingInfo('Kandy Central Market (Maha Maluwa Pola)', storeParkingOverrides)
                    );
                    const p2 = formatStoreParking(
                      storeParkingOverrides[merchantShopName] ||
                        storeParkingOverrides["Kamal's Kade"] || {
                          totalSpots: merchantParkingSpots,
                          parkingType: merchantParkingType,
                          recentReport: { level: 'Easy', timeAgo: '10 min ago', minutesAgo: 10 },
                        }
                    );
                    const p3 = formatStoreParking(
                      getStoreParkingInfo('Cargills Food City – Peradeniya Road', storeParkingOverrides)
                    );

                    return (
                      <>
                        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs hover:border-amber-300 transition">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-bold text-sm text-stone-900">Kandy Central Market (Maha Maluwa)</h4>
                              <p className="text-xs text-stone-500 mt-0.5">
                                📍 450m away • Market Square, Dalada Veediya
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 mt-3">
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                              High: Busy
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                              👍 98% {t.verifiedFresh}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-600 mt-2.5 pt-2 border-t border-stone-100 flex items-center gap-1.5">
                            <Car className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                            <span>
                              {p1.capacityLine} <strong className="text-stone-800">{p1.statusLine}</strong>
                            </span>
                          </p>
                        </div>

                        {/* Vendor 2 */}
                        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs hover:border-amber-300 transition">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-bold text-sm text-stone-900">{merchantShopName}</h4>
                              <p className="text-xs text-stone-500 mt-0.5">
                                📍 150m away • Neighborhood Grocery
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 mt-3">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Low: Fast service
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                              👍 94% {t.verifiedFresh}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-600 mt-2.5 pt-2 border-t border-stone-100 flex items-center gap-1.5">
                            <Car className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                            <span>
                              {p2.capacityLine} <strong className="text-stone-800">{p2.statusLine}</strong>
                            </span>
                          </p>
                        </div>

                        {/* Vendor 3 */}
                        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs hover:border-amber-300 transition">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-bold text-sm text-stone-900">Cargills Food City</h4>
                              <p className="text-xs text-stone-500 mt-0.5">
                                📍 300m away • Supermarket Chain
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 mt-3">
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                              Medium: 3-5 waiting
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
                              ⚡ 82% Updated
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-600 mt-2.5 pt-2 border-t border-stone-100 flex items-center gap-1.5 flex-wrap">
                            <Car className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                            <span>
                              {p3.capacityLine} <strong className="text-stone-800">{p3.statusLine}</strong>
                            </span>
                            {p3.isPrediction && (
                              <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.2">
                                Prediction
                              </span>
                            )}
                          </p>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 5. LIST ENTRY SCREEN (Screenshot 7) */}
        {currentScreen === 'shopper_list_entry' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-28">
            <div className="p-4 bg-white border-b border-stone-200/60">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setCurrentScreen('shopper_home')}
                  className="h-8 w-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                    {t.addItemsSubtitle}
                  </p>
                  <h2 className="text-base font-extrabold text-stone-900">{t.createList}</h2>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Input Box with Mic & Camera */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={listInputText}
                    onChange={(e) => setListInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddItem(listInputText);
                    }}
                    placeholder="e.g. rice 5kg, coconut, dhal 1kg"
                    className="w-full rounded-2xl border border-stone-300 bg-white py-3.5 pl-4 pr-20 text-xs focus:border-[#C85200] focus:outline-none shadow-2xs"
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    <button
                      onClick={() => setScannerType('mic')}
                      title="Voice input"
                      className="p-1.5 rounded-full hover:bg-stone-100 text-stone-600"
                    >
                      <Mic className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setScannerType('camera')}
                      title="Scan handwritten list"
                      className="p-1.5 rounded-full hover:bg-stone-100 text-amber-700"
                    >
                      <Camera className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <button
                  onClick={() => handleAddItem(listInputText)}
                  className="rounded-2xl bg-stone-300 hover:bg-stone-400 px-3.5 py-3.5 text-xs font-bold text-stone-800 transition shrink-0"
                >
                  Add Item
                </button>
              </div>

              {/* Quick Sri Lankan Staples Chips */}
              <div>
                <p className="text-xs font-semibold text-stone-600 mb-2">{t.quickStaples}</p>
                <div className="flex flex-wrap gap-2">
                  {['+ rice 5kg', '+ coconut 2', '+ dhal 1kg', '+ red onions 500g', '+ carrots 500g', '+ green chillies 100g'].map(
                    (chip) => (
                      <button
                        key={chip}
                        onClick={() => handleAddItem(chip)}
                        className="rounded-xl border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 px-3 py-1.5 text-xs font-medium text-stone-700 transition active:scale-95"
                      >
                        {chip}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Your Grocery List */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-stone-900">
                    {t.yourList} ({groceryList.length})
                  </h3>
                  <span className="text-[11px] text-stone-400">{t.tapToRemove}</span>
                </div>

                {groceryList.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-stone-300 p-8 text-center bg-white">
                    <p className="text-xs text-stone-400">Your grocery list is empty.</p>
                    <button
                      onClick={handleResetDemo}
                      className="mt-2 text-xs font-bold text-[#C85200] hover:underline"
                    >
                      Load Sample Sri Lankan Staples
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {groceryList.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-amber-50/80 border border-amber-100 flex items-center justify-center text-xl shrink-0">
                            {item.icon}
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-stone-900">{item.name}</h4>
                            <p className="text-[11px] text-stone-500">
                              Input: "{item.inputRaw || item.name}" • {item.quantity} {item.unit}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleRemoveItem(item.id)}
                          className="h-7 w-7 rounded-full hover:bg-stone-100 text-stone-400 hover:text-stone-700 flex items-center justify-center"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Sticky Bottom Action */}
            {groceryList.length > 0 && (
              <div className="fixed bottom-16 left-0 right-0 max-w-md mx-auto p-4 bg-gradient-to-t from-[#FAF9F5] via-[#FAF9F5] to-transparent">
                <button
                  onClick={() => setCurrentScreen('shopper_matching')}
                  className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-4 text-sm font-bold text-white shadow-lg shadow-orange-900/20 transition active:scale-[0.98]"
                >
                  {t.submitAndMatch} ({groceryList.length})
                </button>
              </div>
            )}
          </div>
        )}

        {/* 6. PRODUCT IDENTIFICATION SCREEN (Screenshot 8) */}
        {currentScreen === 'shopper_matching' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-28">
            <div className="p-4 bg-white border-b border-stone-200/60">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setCurrentScreen('shopper_list_entry')}
                  className="h-8 w-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                    {t.reviewSubtitle}
                  </p>
                  <h2 className="text-base font-extrabold text-stone-900">{t.recognizedProducts}</h2>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Green matched status alert banner */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
                <div className="flex items-start gap-3">
                  <div className="h-6 w-6 rounded-full bg-emerald-700 text-white flex items-center justify-center text-xs shrink-0 mt-0.5">
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-emerald-950">
                      {groceryList.length} {t.itemsMatched}
                    </h4>
                    <p className="text-[11px] text-emerald-800 mt-0.5">
                      {t.readyToScan}
                    </p>
                  </div>
                </div>
              </div>

              {/* Matched Items List */}
              {groceryList.some((i) => i.needsConfirmation) && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 flex items-start gap-2.5 text-xs text-amber-950">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="leading-snug">
                    Some items have uncertain or unmatched catalog entries. Tap <strong>Edit match</strong> to confirm them — unmatched items will show as missing rather than invented prices.
                  </p>
                </div>
              )}

              <div className="space-y-3">
                {groceryList.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-2xl border bg-white p-4 shadow-xs ${
                      item.needsConfirmation ? 'border-amber-300 bg-amber-50/20' : 'border-stone-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <div className="h-12 w-12 rounded-xl bg-amber-50/70 border border-amber-100 flex items-center justify-center text-2xl shrink-0">
                          {item.icon}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-sm font-bold text-stone-900">{item.name}</h4>
                            {item.needsConfirmation ? (
                              <span className="rounded bg-amber-100 text-amber-900 text-[9px] font-extrabold px-1.5 py-0.5">
                                Confirm Match
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-100 text-emerald-800 text-[9px] font-extrabold px-1.5 py-0.5">
                                Catalog Matched
                              </span>
                            )}
                            {item.source === 'gemini_ai_confirmed' && (
                              <span className="rounded bg-orange-100 text-[#C85200] text-[9px] font-bold px-1.5 py-0.5">
                                Gemini Confirmed
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-stone-500 mt-0.5">
                            Input: &ldquo;{item.inputRaw || item.name}&rdquo; • {item.category}
                          </p>
                          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                            <span className="inline-block rounded bg-amber-100/70 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                              {item.quantity} {item.unit}
                            </span>
                            {item.normalizedBaseQty && item.priceUnit && (
                              <span className="text-[10px] text-stone-500 font-medium">
                                (= {item.normalizedBaseQty} {item.priceUnit})
                              </span>
                            )}
                          </div>
                          {item.matchReason && (
                            <p className="text-[10px] text-amber-800 mt-1 leading-snug">
                              {item.matchReason}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => setEditingMatchItem(item)}
                        className="flex items-center gap-1 text-xs font-semibold text-[#C85200] hover:text-amber-800 pt-0.5 shrink-0"
                      >
                        <span>✏️</span>
                        <span>Edit match</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom action */}
            <div className="fixed bottom-16 left-0 right-0 max-w-md mx-auto p-4 bg-gradient-to-t from-[#FAF9F5] via-[#FAF9F5] to-transparent">
              <button
                onClick={() => setCurrentScreen('shopper_comparison')}
                className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-4 text-sm font-bold text-white shadow-lg shadow-orange-900/20 transition active:scale-[0.98]"
              >
                {t.compareNearby}
              </button>
            </div>
          </div>
        )}

        {/* 7. PRICE COMPARISON SCREEN (Screenshot 9) */}
        {currentScreen === 'shopper_comparison' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-28">
            <div className="p-4 bg-white border-b border-stone-200/60">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setCurrentScreen('shopper_matching')}
                  className="h-8 w-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                    {t.liveRatesSubtitle}
                  </p>
                  <h2 className="text-base font-extrabold text-stone-900">{t.priceComparison}</h2>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Item selector chips if user has multiple items */}
              {groceryList.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {groceryList.map((item, idx) => (
                    <button
                      key={item.id}
                      onClick={() => setSelectedComparisonIndex(idx)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shrink-0 transition ${
                        selectedComparisonIndex === idx
                          ? 'bg-[#C85200] text-white shadow-xs'
                          : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      <span>{item.icon}</span>
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Item focus card */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-amber-50/70 border border-amber-100 flex items-center justify-center text-2xl shrink-0">
                  {currentItemToCompare.icon}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-stone-900">{currentItemToCompare.name}</h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Comparing prices for {currentItemToCompare.quantity} {currentItemToCompare.unit}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-stone-600 mb-2">Nearby Vendors for this item:</p>
                <div className="space-y-3">
                  {vendorRates.map((v) => (
                    <div
                      key={v.vendorId}
                      className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
                        v.isBestPrice ? 'border-emerald-300 ring-1 ring-emerald-200' : 'border-stone-200'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-sm text-stone-900">{v.vendorName}</h4>
                            {v.isBestPrice && (
                              <span className="rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.5">
                                {t.bestPrice}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            {v.vendorType} • {v.address}
                          </p>
                        </div>

                        <div className="text-right">
                          {v.dataSource === 'missing' ? (
                            <span className="inline-block rounded-lg bg-amber-50 border border-amber-200 px-2 py-1 text-[10px] font-bold text-amber-900">
                              Missing / OOS
                            </span>
                          ) : (
                            <>
                              <span className="text-base font-extrabold text-stone-900">
                                LKR {v.totalPrice.toLocaleString()}
                              </span>
                              <p className="text-[10px] text-stone-400">
                                LKR {v.pricePerUnit}/{currentItemToCompare.priceUnit || currentItemToCompare.unit}
                              </p>
                              <p className="text-[9px] font-bold text-stone-500">
                                {v.dataSource === 'verified_live' ? 'Verified Live' : 'Demo Rate'}
                              </p>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-3 pt-2 border-t border-stone-100 text-[11px]">
                        <span className="text-stone-500">📍 {v.distance}</span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                            v.crowd === 'high'
                              ? 'bg-rose-50 text-rose-700'
                              : v.crowd === 'medium'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              v.crowd === 'high'
                                ? 'bg-rose-500'
                                : v.crowd === 'medium'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                          />
                          {v.crowdText}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                          {v.freshness}
                        </span>
                      </div>
                      {(() => {
                        const vp = formatStoreParking(
                          getStoreParkingInfo(v.vendorName, storeParkingOverrides)
                        );
                        return (
                          <p className="text-[10px] text-stone-600 mt-2 flex items-center gap-1.5 flex-wrap">
                            <Car className="h-3 w-3 text-stone-400 shrink-0" />
                            <span>
                              {vp.capacityLine} <strong className="text-stone-800">{vp.statusLine}</strong>
                            </span>
                            {vp.isPrediction && (
                              <span className="text-[9px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded px-1">
                                Prediction
                              </span>
                            )}
                          </p>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              </div>

              {/* Community Notes & Comments (Requirement 5) */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between pb-2.5 border-b border-stone-100">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-orange-800 text-sm font-bold">
                      💬
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-stone-900">Community Notes &amp; Updates</h4>
                      <p className="text-[10px] text-stone-400">Live tips from verified neighborhood shoppers</p>
                    </div>
                  </div>
                  <span className="rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 border border-emerald-200/80">
                    Live Feed
                  </span>
                </div>

                {/* 2-3 Recent Mock Comments with Timestamps */}
                <div className="space-y-2.5 my-3 max-h-52 overflow-y-auto pr-0.5">
                  {communityComments.map((comm) => (
                    <div
                      key={comm.id}
                      className="rounded-xl bg-[#FAF9F5] border border-stone-200/70 p-2.5 text-xs text-left"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm">{comm.avatar}</span>
                          <span className="font-bold text-stone-800 text-[11px]">{comm.author}</span>
                          {comm.verifiedShopper && (
                            <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded">
                              Verified
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-stone-400">{comm.timestamp}</span>
                      </div>
                      <p className="text-[11px] text-stone-600 leading-relaxed">{comm.comment}</p>
                      {comm.vendorMention && (
                        <span className="inline-block mt-1 text-[9px] font-semibold text-amber-900 bg-amber-50 border border-amber-200/60 rounded px-1.5 py-0.2">
                          📍 {comm.vendorMention}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Add Quick Note Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newCommentInput.trim()) return;
                    const newComm: CommunityComment = {
                      id: `comm-${Date.now()}`,
                      author: `${userName} (You)`,
                      avatar: '🛒',
                      timestamp: 'Just now',
                      comment: newCommentInput.trim(),
                      vendorMention: currentItemToCompare.name,
                      verifiedShopper: true,
                    };
                    setCommunityComments((prev) => [newComm, ...prev]);
                    setNewCommentInput('');
                    showToast('Comment posted to community shoppers!');
                  }}
                  className="flex items-center gap-1.5 pt-1"
                >
                  <input
                    type="text"
                    value={newCommentInput}
                    onChange={(e) => setNewCommentInput(e.target.value)}
                    placeholder="Type note: 'Queue is short', 'Fresh batch unpacked'..."
                    className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#C85200] focus:outline-none shadow-2xs placeholder:text-stone-400"
                  />
                  <button
                    type="submit"
                    disabled={!newCommentInput.trim()}
                    className="rounded-xl bg-[#C85200] hover:bg-[#B04700] disabled:bg-stone-200 disabled:text-stone-400 px-3 py-2 text-xs font-bold text-white shadow-xs transition shrink-0 active:scale-95"
                  >
                    Post Note
                  </button>
                </form>
              </div>
            </div>

            {/* Bottom action */}
            <div className="fixed bottom-16 left-0 right-0 max-w-md mx-auto p-4 bg-gradient-to-t from-[#FAF9F5] via-[#FAF9F5] to-transparent">
              <button
                onClick={() => setCurrentScreen('shopper_basket')}
                className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-4 text-sm font-bold text-white shadow-lg shadow-orange-900/20 transition active:scale-[0.98]"
              >
                {t.optimizeBasket}
              </button>
            </div>
          </div>
        )}

        {/* 8. OPTIMIZED BASKET SCREEN (Screenshot 10) */}
        {currentScreen === 'shopper_basket' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-28">
            <div className="p-4 bg-white border-b border-stone-200/60">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setCurrentScreen('shopper_comparison')}
                  className="h-8 w-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                    SATHIYE KADE
                  </p>
                  <h2 className="text-base font-extrabold text-stone-900">{t.optimizedBasket}</h2>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Forest Green Card (Calculated Savings & Sustainability) */}
              <div className="rounded-2xl bg-[#143B2A] p-5 text-white shadow-lg shadow-emerald-950/20 relative overflow-hidden">
                <div className="absolute right-0 bottom-0 opacity-10 translate-x-4 translate-y-4">
                  <ShoppingCart className="h-32 w-32" />
                </div>
                <p className="text-[11px] font-bold tracking-wider text-emerald-300/90 uppercase">
                  {t.estimatedSavings} (CALCULATED)
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-white">
                    LKR {calculatedSavings.toLocaleString()}
                  </span>
                  <span className="text-xs text-emerald-200">{t.savedToday}</span>
                </div>

                <div className="mt-4">
                  <div className="h-1.5 w-full bg-emerald-950/60 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(8, savingsPercent))}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-emerald-200/90 mt-1.5 font-medium">
                    <span>{savingsPercent}% vs highest Kandy store</span>
                    <span>
                      Est. {formatCo2(cheapestPlan.sustainability.co2SavedGrams)} saved
                    </span>
                  </div>
                </div>
              </div>

              {/* Calculated Cheapest Store Line Breakdown */}
              <div>
                <p className="text-xs font-bold text-stone-400 tracking-wider uppercase mb-2">
                  CHEAPEST CALCULATED PLAN ({cheapestPlan.pricedItemsCount}/{cheapestPlan.totalItemsCount} PRICED)
                </p>

                <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-stone-100 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xl">🏪</span>
                      <div className="min-w-0">
                        <h4 className="font-bold text-sm text-stone-900 truncate">
                          {cheapestPlan.primaryStore.name}
                        </h4>
                        <p className="text-[10px] text-stone-500">
                          {cheapestPlan.oneWayDistanceKm.toFixed(1)} km · {cheapestPlan.totalTripTimeLabel} ·{' '}
                          {cheapestPlan.primaryStore.acceptsCard ? 'Cards OK' : 'Cash only'}
                        </p>
                      </div>
                    </div>
                    <span className="rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 shrink-0">
                      {cheapestPlan.verifiedLiveCount > 0 ? 'Verified + Demo' : 'Demo Baseline'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {cheapestPlan.lineItems.map((li) => (
                      <div key={li.groceryItem.id} className="flex items-center justify-between text-xs py-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span>{li.groceryItem.icon}</span>
                          <div className="min-w-0">
                            <span className="font-semibold text-stone-900 block truncate">
                              {li.groceryItem.name}
                            </span>
                            <p className="text-[10px] text-stone-400">
                              {li.groceryItem.quantity} {li.groceryItem.unit}
                              {li.unitPriceLkr ? ` • LKR ${li.unitPriceLkr}/${li.priceUnit}` : ' • Price unavailable'}
                            </p>
                          </div>
                        </div>
                        {li.status === 'priced' && li.lineTotalLkr !== null ? (
                          <span className="font-bold text-stone-900 shrink-0">
                            LKR {li.lineTotalLkr.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">
                            Missing
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Total & Sticky Primary CTA */}
            <div className="fixed bottom-16 left-0 right-0 max-w-md mx-auto p-4 bg-gradient-to-t from-[#FAF9F5] via-[#FAF9F5] to-transparent">
              <div className="flex items-center justify-between mb-2 px-1">
                <div>
                  <span className="text-xs text-stone-600 font-semibold">{t.totalBasketValue}</span>
                  <p className="text-[10px] text-stone-400">
                    {cheapestPlan.pricedItemsCount}/{cheapestPlan.totalItemsCount} items • {originLocation}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-lg font-extrabold text-stone-900">
                    LKR {totalOptimizedPrice.toLocaleString()}
                  </span>
                  <button
                    onClick={() => setCurrentScreen('shopper_summary')}
                    className="block text-[10px] font-bold text-[#C85200] hover:underline"
                  >
                    View savings &amp; CO₂ summary
                  </button>
                </div>
              </div>
              <button
                onClick={() => setCurrentScreen('shopper_preferences')}
                className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-4 text-sm font-black text-white shadow-lg shadow-orange-950/20 transition active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <span>Compare Best Value / Cheapest / Convenient</span>
                <ArrowRight className="h-4 w-4 text-white" />
              </button>
            </div>
          </div>
        )}

        {/* SCREEN 2: CHOOSE TODAY'S PRIORITIES */}
        {currentScreen === 'shopper_preferences' && (
          <PreferencesScreen
            groceryList={groceryList}
            originLocation={originLocation}
            destinationLocation={destinationLocation}
            onUpdateLocations={(origin, dest) => {
              setOriginLocation(origin);
              setDestinationLocation(dest);
              persistCurrentPreferencesIfSignedIn({ originLocation: origin });
              showToast('Updated route endpoints!');
            }}
            selectedPriorities={selectedPriorities}
            onTogglePriority={(pid) => {
              const next = selectedPriorities.includes(pid)
                ? selectedPriorities.filter((id) => id !== pid)
                : [...selectedPriorities, pid];
              handleTogglePriority(pid);
              persistCurrentPreferencesIfSignedIn({ selectedPriorities: next });
            }}
            timeLimit={timeLimit}
            setTimeLimit={(val) => {
              setTimeLimit(val);
              persistCurrentPreferencesIfSignedIn({ timeLimit: val });
            }}
            underBudgetToggle={underBudgetToggle}
            setUnderBudgetToggle={(val) => {
              setUnderBudgetToggle(val);
              persistCurrentPreferencesIfSignedIn({ underBudgetToggle: val });
            }}
            onBack={() => setCurrentScreen('shopper_basket')}
            onFindBestOption={() => {
              window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
              document.documentElement.scrollTop = 0;
              document.body.scrollTop = 0;
              if (appContainerRef.current) {
                appContainerRef.current.scrollTop = 0;
              }
              setActiveRouteStore(liveEngineResult.recommendedPlan.primaryStore.name);
              setSelectedPlanForDetails(liveEngineResult.recommendedPlan);
              setCurrentScreen('shopper_recommendation');
            }}
          />
        )}

        {/* SCREEN 3: PERSONALIZED RECOMMENDATION */}
        {currentScreen === 'shopper_recommendation' && (
          <RecommendationScreen
            selectedPriorities={selectedPriorities}
            groceryList={groceryList}
            originLocation={originLocation}
            transportMode={transportMode}
            timeLimit={timeLimit}
            underBudgetToggle={underBudgetToggle}
            merchantProducts={merchantProducts}
            shopPrices={shopPrices}
            discoveredShops={discoveredShops}
            registeredSuppliers={registeredSuppliers}
            routeMatrix={routeMatrix}
            mapsStatus={{
              isLoading: mapsLoading,
              error: mapsError,
              attribution: mapsAttribution,
              provider: mapsProvider,
              fallbackReason: mapsFallbackReason,
            }}
            onRefreshLiveShops={() => {
              void loadLiveKandyShopsAndRoutes(originLocation, transportMode, true);
            }}
            onOpenSupplierRegistration={() => {
              setEditingSupplier(null);
              setIsSupplierModalOpen(true);
            }}
            sustainabilityAssumptions={sustainabilityAssumptions}
            onUpdateSustainabilityAssumptions={setSustainabilityAssumptions}
            onBack={() => setCurrentScreen('shopper_preferences')}
            onStartRoute={(store, plan) => {
              if (store) setActiveRouteStore(store);
              if (plan) setSelectedPlanForDetails(plan);
              setIsRouteModalOpen(true);
            }}
            onSeeWhy={(plan) => {
              if (plan) setSelectedPlanForDetails(plan);
              setCurrentScreen('shopper_why_recommended');
            }}
            onOpenCommunityUpdate={() => {
              setActiveRouteStore(
                selectedPlanForDetails?.primaryStore.name ||
                  liveEngineResult.recommendedPlan.primaryStore.name
              );
              setCurrentScreen('shopper_community_update');
            }}
            communityReports={communityReportsList}
            storeParkingOverrides={storeParkingOverrides}
          />
        )}

        {/* SCREEN 4: WHY THIS IS RECOMMENDED */}
        {currentScreen === 'shopper_why_recommended' && (
          <WhyRecommendedScreen
            selectedPriorities={selectedPriorities}
            groceryList={groceryList}
            originLocation={originLocation}
            transportMode={transportMode}
            timeLimit={timeLimit}
            underBudgetToggle={underBudgetToggle}
            merchantProducts={merchantProducts}
            shopPrices={shopPrices}
            discoveredShops={discoveredShops}
            registeredSuppliers={registeredSuppliers}
            routeMatrix={routeMatrix}
            sustainabilityAssumptions={sustainabilityAssumptions}
            selectedPlan={selectedPlanForDetails}
            onBack={() => setCurrentScreen('shopper_recommendation')}
            onChangePriorities={() => setCurrentScreen('shopper_preferences')}
            onStartRoute={(store, plan) => {
              if (store) setActiveRouteStore(store);
              if (plan) setSelectedPlanForDetails(plan);
              setIsRouteModalOpen(true);
            }}
            storeParkingOverrides={storeParkingOverrides}
          />
        )}

        {/* SCREEN 5: POST-VISIT COMMUNITY UPDATE */}
        {currentScreen === 'shopper_community_update' && (
          <PostVisitFeedbackScreen
            storeName={activeRouteStore || 'Keells – Kandy City Centre'}
            onBack={() => setCurrentScreen('shopper_recommendation')}
            onViewRecommendations={() => setCurrentScreen('shopper_recommendation')}
            onSubmit={(newReport: Partial<CommunityUpdateReport>) => {
              const targetStore = activeRouteStore || 'Keells – Kandy City Centre';
              const fullReport: CommunityUpdateReport = {
                id: `rep-${Date.now()}`,
                type: (newReport.type as any) || 'freshness',
                text: newReport.text || 'Fresh items verified by shopper',
                author: firebaseUser ? userName : 'Shopper (Local Demo)',
                timeAgo: 'Just now',
                helpfulCount: 0,
                isHelpfulVoted: false,
                storeName: targetStore,
                crowdRating: newReport.crowdRating,
                parkingRating: newReport.parkingRating,
                freshnessRating: newReport.freshnessRating,
                itemsFoundRating: newReport.itemsFoundRating,
                tags: newReport.tags,
                source: firebaseUser ? 'community_verified' : 'demo_baseline',
                authorUid: firebaseUser?.uid,
                createdAtIso: new Date().toISOString(),
              };
              setCommunityReportsList((prev) => [fullReport, ...prev]);

              if (firebaseUser) {
                void publishCommunityReport(firebaseUser.uid, fullReport);
              }

              if (newReport.parkingRating) {
                const existingParking = getStoreParkingInfo(targetStore, storeParkingOverrides);
                setStoreParkingOverrides((prev) => ({
                  ...prev,
                  [targetStore]: {
                    ...existingParking,
                    recentReport: {
                      level: newReport.parkingRating!,
                      timeAgo: 'Just now',
                      minutesAgo: 0,
                    },
                  },
                }));
              }

              showToast(
                firebaseUser
                  ? 'Thank you! Community update saved to Firestore.'
                  : 'Update added locally (sign in with Google to share with cloud).'
              );
            }}
          />
        )}

        {/* 9. SAVINGS SUMMARY SCREEN (Screenshot 11) */}
        {currentScreen === 'shopper_summary' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-28">
            <div className="p-4 bg-white border-b border-stone-200/60">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setCurrentScreen('shopper_basket')}
                  className="h-8 w-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                    {t.congrats}
                  </p>
                  <h2 className="text-base font-extrabold text-stone-900">{t.savingsSummary}</h2>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Celebration Card */}
              <div className="rounded-2xl border border-emerald-300 bg-white p-6 shadow-xs text-center">
                <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-3xl">
                  🎉
                </div>
                <span className="rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold px-2.5 py-0.5 tracking-wider uppercase">
                  {t.basketOptimized}
                </span>
                <h3 className="text-xl font-extrabold text-stone-900 mt-2">
                  {t.youSaved} LKR {calculatedSavings.toLocaleString()} ({savingsPercent}%)
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  Plus est. {formatCo2(bestValuePlan.sustainability.co2SavedGrams)} avoided vs{' '}
                  {bestValuePlan.sustainability.baselineDistanceKm} km baseline loop
                </p>
              </div>

              {/* Basket Price Comparison Bar Chart */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                <h4 className="text-xs font-bold text-stone-900">Calculated Basket Comparison</h4>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Cheapest Kandy option vs highest single-store supermarket total
                </p>

                <div className="mt-4 space-y-3">
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="flex items-center gap-1.5 text-stone-800">
                        <span className="h-2 w-2 rounded-full bg-emerald-800" />
                        {cheapestPlan.primaryStore.shortName}
                      </span>
                      <span className="font-bold text-stone-900">
                        LKR {totalOptimizedPrice.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-3 w-full bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#143B2A] rounded-full"
                        style={{
                          width: `${
                            totalSupermarketPrice > 0
                              ? Math.round((totalOptimizedPrice / totalSupermarketPrice) * 100)
                              : 70
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="flex items-center gap-1.5 text-stone-500">
                        <span className="h-2 w-2 rounded-full bg-stone-400" />
                        Highest Single-Store Price
                      </span>
                      <span className="font-bold text-stone-700">
                        LKR {totalSupermarketPrice.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-3 w-full bg-stone-100 rounded-full overflow-hidden">
                      <div className="h-full bg-stone-300 rounded-full w-full" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Suggested Shopping Route + Sustainability */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-amber-700">🚶</span>
                  <h4 className="text-xs font-bold text-stone-900">{t.suggestedRoute}</h4>
                </div>

                <div className="space-y-3 pl-1">
                  <div className="flex items-start gap-3">
                    <div className="h-6 w-6 rounded-full bg-amber-100 text-amber-800 font-bold text-xs flex items-center justify-center shrink-0">
                      1
                    </div>
                    <div className="flex-1 flex justify-between items-start gap-2">
                      <div>
                        <h5 className="text-xs font-bold text-stone-900">
                          {bestValuePlan.primaryStore.name}
                        </h5>
                        <p className="text-[11px] text-stone-500">
                          {bestValuePlan.pricedItemsCount}/{bestValuePlan.totalItemsCount} items priced ·{' '}
                          {bestValuePlan.totalTripTimeLabel} · Est.{' '}
                          {formatCo2(bestValuePlan.sustainability.estimatedCo2Grams)}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-stone-900 shrink-0">
                        LKR {bestValuePlan.netBasketLkr.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom action */}
            <div className="fixed bottom-16 left-0 right-0 max-w-md mx-auto p-4 bg-gradient-to-t from-[#FAF9F5] via-[#FAF9F5] to-transparent">
              <button
                onClick={() => {
                  navigateToShopperTab('home');
                  showToast('Smart basket saved to your purchase history!');
                }}
                className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-4 text-sm font-bold text-white shadow-lg shadow-orange-900/20 transition active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <span>{t.done}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* 10. CLEARANCE TAB SCREEN (Screenshot 6) */}
        {currentScreen === 'shopper_clearance' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-24">
            <div className="p-4 bg-white border-b border-stone-200/60">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigateToShopperTab('home')}
                  className="h-8 w-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                    {t.clearanceSubtitle}
                  </p>
                  <h2 className="text-base font-extrabold text-stone-900">{t.clearanceTitle}</h2>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Search clearance input */}
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  value={clearanceSearch}
                  onChange={(e) => setClearanceSearch(e.target.value)}
                  placeholder="Search clearance items or vendors..."
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3 text-xs focus:border-[#C85200] focus:outline-none"
                />
              </div>

              {/* Category Pills */}
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {['All', 'Vegetables', 'Dairy & Eggs', 'Fruits', 'Bakery'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setClearanceFilter(cat)}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold shrink-0 transition ${
                      clearanceFilter === cat
                        ? 'bg-stone-900 text-white'
                        : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px] text-stone-500 font-semibold px-1">
                <span>
                  {clearanceItems.length} {t.dealsAvailable}
                </span>
                <span>Updated 10m ago</span>
              </div>

              {/* Deals List */}
              <div className="space-y-3">
                {clearanceItems
                  .filter((item) => {
                    const matchCategory = clearanceFilter === 'All' || item.category === clearanceFilter;
                    const matchSearch =
                      item.title.toLowerCase().includes(clearanceSearch.toLowerCase()) ||
                      item.vendor.toLowerCase().includes(clearanceSearch.toLowerCase());
                    return matchCategory && matchSearch;
                  })
                  .map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex items-start gap-3">
                          <div className="h-12 w-12 rounded-xl bg-amber-50/70 border border-amber-100 flex items-center justify-center text-2xl shrink-0">
                            {item.icon}
                          </div>
                          <div>
                            <h4 className="font-bold text-sm text-stone-900">{item.title}</h4>
                            <p className="text-[11px] text-stone-500 mt-0.5">
                              📍 {item.vendor} • {item.distance}
                            </p>
                            <div className="flex items-center gap-2 mt-1 text-[10px] text-stone-400">
                              <span>⏱ {item.expiresIn}</span>
                              <span>•</span>
                              <span>{item.stockLeft}</span>
                            </div>
                          </div>
                        </div>

                        <span className="rounded bg-rose-600 text-white font-extrabold text-xs px-2 py-0.5">
                          -{item.discountPercent}%
                        </span>
                      </div>

                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-stone-100">
                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-base font-extrabold text-emerald-800">
                              LKR {item.discountPrice}
                            </span>
                            <span className="text-xs text-stone-400 line-through">
                              LKR {item.originalPrice}
                            </span>
                            <span className="text-[11px] text-stone-500">/{item.unit}</span>
                          </div>
                          <p className="text-[10px] font-semibold text-emerald-700">
                            Save LKR {item.originalPrice - item.discountPrice}
                          </p>
                        </div>

                        <button
                          onClick={() => {
                            handleAddItem(item.title);
                            showToast(`Added discounted ${item.title} to your list!`);
                          }}
                          className="rounded-xl bg-stone-900 hover:bg-stone-800 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition active:scale-95"
                        >
                          {t.addToList}
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* 11. SHOPPER PROFILE SCREEN (Screenshot 12) */}
        {currentScreen === 'shopper_profile' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-24">
            <div className="p-4 bg-white border-b border-stone-200/60">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#C85200] text-white font-bold text-sm flex items-center justify-center">
                  SK
                </div>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                    {t.managePreferences}
                  </p>
                  <h2 className="text-base font-extrabold text-stone-900">{t.shopperProfile}</h2>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* User & Firestore Cloud Sync Card */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-12 w-12 rounded-2xl bg-amber-100 flex items-center justify-center text-2xl shrink-0">
                      👨‍💼
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-base text-stone-900 truncate">{userName}</h3>
                      <p className="text-xs text-stone-500 truncate">
                        {firebaseUser ? 'Signed in with Google' : 'Demo Profile (Local Session)'}
                      </p>
                    </div>
                  </div>
                  {firebaseUser ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[10px] font-bold text-emerald-800 shrink-0">
                      <Cloud className="h-3 w-3" />
                      Synced
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2.5 py-1 text-[10px] font-bold text-stone-600 shrink-0">
                      <CloudOff className="h-3 w-3" />
                      Demo Mode
                    </span>
                  )}
                </div>

                {!firebaseUser ? (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleSignIn}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-stone-900 hover:bg-stone-800 py-2.5 text-xs font-bold text-white transition"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                    <span>Sign in with Google to Sync Lists &amp; Preferences</span>
                  </button>
                ) : (
                  <p className="text-[10px] text-stone-500">
                    Your shopping list and preferences are stored privately in Firestore under your account.
                  </p>
                )}
              </div>

              {/* Savings Stat Card */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-xl shrink-0">
                  💰
                </div>
                <div>
                  <h4 className="text-xs font-bold text-stone-800">{t.cumulativeSavings}</h4>
                  <p className="text-xs font-semibold text-emerald-700 mt-0.5">{t.savedAcross}</p>
                </div>
              </div>

              {/* Shopping Preferences Card */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-stone-900">{t.preferences}</h4>
                  <button
                    onClick={() => setCurrentScreen('shopper_preferences')}
                    className="text-[11px] font-bold text-[#C85200] hover:underline"
                  >
                    Edit trip priorities
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="flex items-center gap-1.5 text-stone-600 font-medium">
                      <span>🏢</span>
                      <span>{t.defaultZone}</span>
                    </span>
                    <span className="font-bold text-stone-900">{originLocation}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="flex items-center gap-1.5 text-stone-600 font-medium">
                      <span>⏱</span>
                      <span>Usual time &amp; travel</span>
                    </span>
                    <span className="font-bold text-stone-900">
                      {timeLimit} ·{' '}
                      {transportMode === 'car'
                        ? 'Car (Parking)'
                        : transportMode === 'tuktuk'
                        ? 'Three-wheeler'
                        : 'Walk / Bus'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-stone-100">
                  <p className="text-[11px] font-semibold text-stone-600 mb-2">
                    Saved priorities (tap to toggle)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {PRIORITY_OPTIONS.map((opt) => {
                      const active = selectedPriorities.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleTogglePriority(opt.id)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold border transition ${
                            active
                              ? 'bg-[#FFF4EB] border-[#C85200] text-[#C85200]'
                              : 'bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100'
                          }`}
                        >
                          {active ? `✓ ${opt.title}` : opt.title}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="flex items-center gap-1.5 text-stone-600 font-medium">
                      <span>🌐</span>
                      <span>{t.language}</span>
                    </span>
                    <span className="font-bold text-stone-900">
                      {language === 'en' ? 'English (English)' : language === 'si' ? 'Sinhala (සිංහල)' : 'Tamil (தமிழ்)'}
                    </span>
                  </div>

                  {/* 3 Segmented Buttons for Functional Language Toggle */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => setLanguage('en')}
                      className={`rounded-xl py-2 text-xs font-semibold border transition ${
                        language === 'en'
                          ? 'bg-[#C85200] text-white border-[#C85200]'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {language === 'en' ? '✓ ' : ''}English
                    </button>
                    <button
                      onClick={() => setLanguage('si')}
                      className={`rounded-xl py-2 text-xs font-semibold border transition ${
                        language === 'si'
                          ? 'bg-[#C85200] text-white border-[#C85200]'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {language === 'si' ? '✓ ' : ''}සිංහල
                    </button>
                    <button
                      onClick={() => setLanguage('ta')}
                      className={`rounded-xl py-2 text-xs font-semibold border transition ${
                        language === 'ta'
                          ? 'bg-[#C85200] text-white border-[#C85200]'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {language === 'ta' ? '✓ ' : ''}தமிழ்
                    </button>
                  </div>
                </div>
              </div>

              {/* Pitch Demo Controls Card */}
              <div className="rounded-2xl border border-stone-200 bg-amber-50/60 p-4 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-950 mb-1">
                  <span>ℹ️</span>
                  <span>{t.pitchControls}</span>
                </div>
                <p className="text-[11px] text-amber-900/80 leading-relaxed mb-3">
                  {t.pitchDesc}
                </p>
                <button
                  onClick={handleResetDemo}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white py-2.5 text-xs font-bold text-amber-950 hover:bg-amber-100/50 shadow-xs transition"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t.resetDemo}</span>
                </button>
              </div>

              {/* Log Out */}
              <button
                onClick={() => {
                  if (firebaseUser) {
                    void signOutFirebase();
                  }
                  setRole('shopper');
                  setCurrentScreen('role_select');
                  showToast('Logged out of Shopper Account');
                }}
                className="w-full flex items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white py-3.5 text-xs font-bold text-stone-700 hover:bg-stone-50 transition shadow-2xs active:scale-[0.98]"
              >
                <LogOut className="h-4 w-4 text-stone-500" />
                <span>{t.logOut}</span>
              </button>
            </div>
          </div>
        )}

        {/* 12. MERCHANT DASHBOARD (Screenshot 13) */}
        {currentScreen === 'merchant_dashboard' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-24">
            {/* Merchant Store Header */}
            <div className="p-4 bg-white border-b border-stone-200/60 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-900 font-bold text-lg flex items-center justify-center border border-amber-200 shrink-0">
                  {merchantSupplierType === 'farmer'
                    ? '🚜'
                    : merchantSupplierType === 'home_gardener'
                    ? '🌱'
                    : merchantSupplierType === 'supermarket'
                    ? '🛒'
                    : '🏪'}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-base font-extrabold text-stone-900 truncate">
                      {merchantShopName}
                    </h2>
                    <span className="rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.5 uppercase">
                      {formatSupplierTypeLabel(merchantSupplierType)}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 truncate">
                    {merchantAddress} • {merchantHours}
                  </p>
                </div>
              </div>

              {/* Prominent Merchant Logout Button (Requirement 7) */}
              <button
                onClick={() => {
                  setRole('shopper');
                  setCurrentScreen('role_select');
                  showToast('Logged out of Merchant Portal');
                }}
                className="flex items-center gap-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-800 transition active:scale-95 shadow-2xs shrink-0"
                title="Log Out of Merchant Portal"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log Out</span>
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* 3 Stat Cards in a row */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-xs">
                  <div className="flex items-center justify-between text-[10px] font-bold text-stone-400">
                    <span>PRODUCTS</span>
                    <span>📦</span>
                  </div>
                  <p className="text-xl font-extrabold text-stone-900 mt-1">{merchantProducts.length}</p>
                  <p className="text-[10px] text-stone-500 mt-0.5">{t.activeInventory}</p>
                </div>

                <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-xs">
                  <div className="flex items-center justify-between text-[10px] font-bold text-stone-400">
                    <span>TODAY'S VIEWS</span>
                    <span>👁</span>
                  </div>
                  <p className="text-xl font-extrabold text-stone-900 mt-1">385</p>
                  <p className="text-[10px] text-emerald-700 font-bold mt-0.5">+18% vs yesterday</p>
                </div>

                <div className="rounded-2xl border border-amber-300 bg-amber-50/50 p-3 shadow-xs">
                  <div className="flex items-center justify-between text-[10px] font-bold text-amber-700">
                    <span>PENDING</span>
                    <span>⚠️</span>
                  </div>
                  <p className="text-xl font-extrabold text-amber-900 mt-1">3</p>
                  <p className="text-[10px] text-amber-800 font-bold mt-0.5">{t.pendingUpdate}</p>
                </div>
              </div>

              {/* Unified Store / Pickup Details Card (Edit-only — already registered during Sign-Up) */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#FFF4EB] border border-[#C85200]/20 flex items-center justify-center text-[#C85200] shrink-0">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-xs text-stone-900">
                        Your Shop &amp; Pickup Details
                      </h4>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        Shown to nearby Kandy shoppers on the map &amp; recommendations.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSupplier({
                        id: myMerchantSupplierId,
                        name: merchantShopName,
                        supplierType: merchantSupplierType,
                        zone: merchantZone,
                        collectionAddress: merchantAddress,
                        collectionNotes: merchantPickupNotes || undefined,
                        location: merchantLocation,
                        openingHours: merchantHours,
                        acceptsCard: merchantAcceptsCard,
                        parkingSpots: merchantParkingSpots,
                        parkingType: merchantParkingType,
                        verifiedSupplier: false,
                        source: 'supplier_registered',
                      });
                      setIsSupplierModalOpen(true);
                    }}
                    className="rounded-lg bg-[#FFF4EB] border border-[#C85200]/30 px-2.5 py-1 text-xs font-bold text-[#C85200] hover:bg-[#FFEAD8] shrink-0"
                  >
                    Edit Details
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 rounded-xl bg-[#FAF9F5] border border-stone-200/70 p-3 text-[11px]">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-stone-500 font-semibold">Location &amp; Map Pin</span>
                    <span className="text-right font-bold text-stone-800">
                      {merchantAddress}
                      <span className="block text-[10px] font-semibold text-emerald-700">
                        Map pin active ({merchantZone})
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-stone-200/60 pt-2">
                    <span className="text-stone-500 font-semibold">Hours &amp; Payment</span>
                    <span className="font-bold text-stone-800">
                      {merchantHours} • {merchantAcceptsCard ? 'Card + Cash' : 'Cash Only'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-stone-200/60 pt-2">
                    <span className="text-stone-500 font-semibold">Parking (one-time)</span>
                    <span className="font-bold text-stone-800">
                      {merchantParkingSpots > 0 && merchantParkingType !== 'street'
                        ? `~${merchantParkingSpots} spots (${formatParkingTypeLabel(merchantParkingType)})`
                        : 'Street / roadside only'}
                    </span>
                  </div>
                  {merchantPickupNotes && (
                    <div className="border-t border-stone-200/60 pt-2 text-[11px] text-stone-600">
                      <span className="font-semibold text-stone-500">Pickup note: </span>
                      {merchantPickupNotes}
                    </div>
                  )}
                </div>
              </div>

              {/* Kandy Wholesale Shift alert card */}
              <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-xl shrink-0">
                    🧅
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-stone-900">Kandy Wholesale Shift</h4>
                    <p className="text-[11px] text-stone-600 mt-1 leading-relaxed">
                      Red Onions dropped LKR 20/kg at Kandy Central wholesale. 14 shoppers near you in Kandy are comparing rates.
                    </p>
                  </div>
                </div>
              </div>

              {/* Post Fresh Stock Today Banner */}
              <div
                onClick={() => setIsBroadcastOpen(true)}
                className="rounded-2xl border border-emerald-400 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-100 p-4 shadow-xs cursor-pointer hover:shadow-md transition"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-xl shadow-xs">
                      📷
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-stone-900">{t.postFreshStock}</h4>
                        <span className="rounded bg-rose-600 text-white text-[9px] font-extrabold px-1.5 py-0.2 tracking-wider">
                          LIVE STORY
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-600 mt-0.5">
                        {t.broadcastSubtitle}
                      </p>
                    </div>
                  </div>
                  <div className="h-8 w-8 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </div>
              </div>

              {/* Quick Actions (3 Cards) */}
              <div>
                <p className="text-xs font-bold text-stone-400 tracking-wider uppercase mb-2">
                  {t.quickActions}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div
                    onClick={() => navigateToMerchantTab('prices')}
                    className="rounded-2xl border border-stone-200 bg-white p-3 text-center shadow-xs cursor-pointer hover:border-amber-300 transition"
                  >
                    <div className="mx-auto mb-1.5 h-10 w-10 rounded-xl bg-orange-50 text-xl flex items-center justify-center">
                      🏷️
                    </div>
                    <h5 className="text-xs font-bold text-stone-900">{t.updatePrices}</h5>
                    <p className="text-[10px] text-stone-400 mt-0.5">Daily rate board</p>
                  </div>

                  <div
                    onClick={() => navigateToMerchantTab('stock')}
                    className="rounded-2xl border border-stone-200 bg-white p-3 text-center shadow-xs cursor-pointer hover:border-amber-300 transition"
                  >
                    <div className="mx-auto mb-1.5 h-10 w-10 rounded-xl bg-amber-50 text-xl flex items-center justify-center">
                      📦
                    </div>
                    <h5 className="text-xs font-bold text-stone-900">Adjust Stock</h5>
                    <p className="text-[10px] text-stone-400 mt-0.5">Inventory status</p>
                  </div>

                  <div
                    onClick={() => navigateToMerchantTab('insights')}
                    className="rounded-2xl border border-stone-200 bg-white p-3 text-center shadow-xs cursor-pointer hover:border-amber-300 transition"
                  >
                    <div className="mx-auto mb-1.5 h-10 w-10 rounded-xl bg-yellow-50 text-xl flex items-center justify-center">
                      💡
                    </div>
                    <h5 className="text-xs font-bold text-stone-900">Demand Insights</h5>
                    <p className="text-[10px] text-stone-400 mt-0.5">Search trends</p>
                  </div>
                </div>
              </div>

              {/* Items Requiring Attention */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold text-stone-400 tracking-wider uppercase">
                    {t.itemsAttention}
                  </p>
                  <button
                    onClick={() => navigateToMerchantTab('prices')}
                    className="text-xs font-semibold text-[#C85200]"
                  >
                    View All
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-amber-50 flex items-center justify-center text-xl shrink-0">
                        🥥
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-stone-900">Fresh Coconut (Medium)</h5>
                        <p className="text-[11px] text-stone-500">
                          LKR 130 / pcs • <span className="text-amber-700 font-semibold">Low Stock</span>
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => navigateToMerchantTab('prices')}
                      className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                    >
                      {t.reviewRate}
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-amber-50 flex items-center justify-center text-xl shrink-0">
                        🥕
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-stone-900">Nuwara Eliya Carrots</h5>
                        <p className="text-[11px] text-stone-500">
                          LKR 360 / kg • <span className="text-amber-700 font-semibold">Pending Update</span>
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => navigateToMerchantTab('prices')}
                      className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                    >
                      {t.reviewRate}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 13. MERCHANT UPDATE PRICES SCREEN (Screenshot 14) */}
        {currentScreen === 'merchant_prices' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-24">
            <div className="p-4 bg-white border-b border-stone-200/60">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => navigateToMerchantTab('dashboard')}
                    className="h-8 w-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div>
                    <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                      {t.setDailyPrices}
                    </p>
                    <h2 className="text-base font-extrabold text-stone-900">{t.updatePrices}</h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCsvImportOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF4EB] border border-[#C85200]/30 hover:bg-[#FCE8D8] px-3 py-1.5 text-[11px] font-extrabold text-[#C85200] transition"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>Import CSV</span>
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Search catalog */}
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search your store catalog..."
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3 text-xs focus:border-[#C85200] focus:outline-none"
                />
              </div>

              {/* Filter pills */}
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {['All', 'Fresh Produce', 'Grains & Staples', 'Pulses & Grains'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setProductCategoryFilter(cat)}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold shrink-0 transition ${
                      productCategoryFilter === cat
                        ? 'bg-stone-900 text-white'
                        : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px] text-stone-500 font-semibold px-1">
                <span>{merchantProducts.length} PRODUCTS</span>
                <span>Tap price to edit inline</span>
              </div>

              {/* Product Rows with Inline Editable Prices */}
              <div className="space-y-2.5">
                {merchantProducts
                  .filter((p) => {
                    const matchCat = productCategoryFilter === 'All' || p.category === productCategoryFilter;
                    const matchSearch = p.name.toLowerCase().includes(productSearch.toLowerCase());
                    return matchCat && matchSearch;
                  })
                  .map((product) => {
                    const isEditing = editingPriceId === product.id;
                    return (
                      <div
                        key={product.id}
                        className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 rounded-xl bg-amber-50/70 border border-amber-100 flex items-center justify-center text-2xl shrink-0">
                            {product.icon}
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-stone-900">{product.name}</h4>
                            <p className="text-[11px] text-stone-500">
                              {product.category} •{' '}
                              <span
                                className={
                                  product.needsUpdate ? 'text-amber-700 font-bold' : 'text-stone-400'
                                }
                              >
                                {product.lastUpdated}
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Inline price box */}
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              value={tempPriceValue}
                              onChange={(e) => setTempPriceValue(Number(e.target.value))}
                              className="w-20 rounded-lg border-2 border-[#C85200] px-2 py-1 text-xs font-bold text-stone-900 focus:outline-none"
                              autoFocus
                            />
                            <button
                              onClick={() => handleSaveInlinePrice(product.id)}
                              className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => setEditingPriceId(null)}
                              className="rounded-lg bg-stone-200 p-1.5 text-stone-700 hover:bg-stone-300"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div
                            onClick={() => {
                              setEditingPriceId(product.id);
                              setTempPriceValue(product.price);
                            }}
                            className="text-right cursor-pointer group px-2 py-1 rounded-xl hover:bg-amber-50 transition border border-transparent hover:border-amber-200"
                          >
                            <div className="flex items-center gap-1 text-sm font-extrabold text-stone-900">
                              <span>LKR {product.price}</span>
                              <span className="text-xs text-amber-700 opacity-60 group-hover:opacity-100">
                                ✏️
                              </span>
                            </div>
                            <p className="text-[10px] text-stone-400">{product.unit}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>

              {/* Merchant Account & Session Card with Prominent Logout (Requirement 7) */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs mt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-stone-900">Merchant Session</h4>
                    <p className="text-[11px] text-stone-400">Kamal Gunaratne • Kandy Vendor #412</p>
                  </div>
                  <button
                    onClick={() => {
                      setRole('shopper');
                      setCurrentScreen('role_select');
                      showToast('Logged out of Merchant Account');
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100 transition shadow-2xs active:scale-95"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Log Out</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Floating Action Button (+) */}
            <button
              onClick={() => setIsAddProductOpen(true)}
              className="fixed bottom-20 right-6 max-w-md h-14 w-14 rounded-full bg-[#C85200] hover:bg-[#B04700] text-white shadow-xl flex items-center justify-center text-2xl transition active:scale-95"
            >
              <Plus className="h-6 w-6" />
            </button>
          </div>
        )}

        {/* 14. MERCHANT INVENTORY & STOCK SCREEN (Screenshot 15) */}
        {currentScreen === 'merchant_stock' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-24">
            <div className="p-4 bg-white border-b border-stone-200/60">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigateToMerchantTab('dashboard')}
                  className="h-8 w-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                    {t.broadcastStock}
                  </p>
                  <h2 className="text-base font-extrabold text-stone-900">{t.inventoryStock}</h2>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Filter items by name or category..."
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3 text-xs focus:border-[#C85200] focus:outline-none"
                />
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {['All', 'Fresh Produce', 'Grains & Staples', 'Pulses & Grains'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setProductCategoryFilter(cat)}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold shrink-0 transition ${
                      productCategoryFilter === cat
                        ? 'bg-stone-900 text-white'
                        : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="text-[11px] text-stone-500 font-semibold px-1">
                {merchantProducts.length} ITEMS IN INVENTORY
              </div>

              {/* Stock Items with Quantity Adjusters & 3 Status Toggles */}
              <div className="space-y-3">
                {merchantProducts
                  .filter((p) => {
                    const matchCat = productCategoryFilter === 'All' || p.category === productCategoryFilter;
                    const matchSearch = p.name.toLowerCase().includes(productSearch.toLowerCase());
                    return matchCat && matchSearch;
                  })
                  .map((product) => (
                    <div
                      key={product.id}
                      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs space-y-3"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex items-start gap-3">
                          <div className="h-10 w-10 rounded-xl bg-amber-50 flex items-center justify-center text-xl shrink-0">
                            {product.icon}
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-stone-900">{product.name}</h4>
                            <p className="text-[11px] text-stone-500">
                              {product.category} • LKR {product.price}/{product.unit.replace('per ', '')}
                            </p>
                          </div>
                        </div>

                        {/* Quantity controls */}
                        <div className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-xl px-2 py-1">
                          <button
                            onClick={() => handleAdjustStockQty(product.id, -1)}
                            className="h-6 w-6 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-xs font-bold text-stone-700 hover:bg-stone-100"
                          >
                            -
                          </button>
                          <span className="text-xs font-extrabold text-stone-900 min-w-12 text-center">
                            {product.stockCount} {product.unit.replace('per ', '')}
                          </span>
                          <button
                            onClick={() => handleAdjustStockQty(product.id, 1)}
                            className="h-6 w-6 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-xs font-bold text-stone-700 hover:bg-stone-100"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {/* 3 Status Toggles */}
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        <button
                          onClick={() => handleToggleStockStatus(product.id, 'in_stock')}
                          className={`rounded-xl py-1.5 text-xs font-semibold flex items-center justify-center gap-1 transition ${
                            product.stockStatus === 'in_stock'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold'
                              : 'bg-stone-50 text-stone-500 border border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          {product.stockStatus === 'in_stock' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                          )}
                          <span>{t.inStock}</span>
                        </button>

                        <button
                          onClick={() => handleToggleStockStatus(product.id, 'low_stock')}
                          className={`rounded-xl py-1.5 text-xs font-semibold flex items-center justify-center gap-1 transition ${
                            product.stockStatus === 'low_stock'
                              ? 'bg-amber-100/70 text-amber-900 border border-amber-300 font-bold'
                              : 'bg-stone-50 text-stone-500 border border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          {product.stockStatus === 'low_stock' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                          )}
                          <span>{t.lowStock}</span>
                        </button>

                        <button
                          onClick={() => handleToggleStockStatus(product.id, 'out_of_stock')}
                          className={`rounded-xl py-1.5 text-xs font-semibold flex items-center justify-center gap-1 transition ${
                            product.stockStatus === 'out_of_stock'
                              ? 'bg-rose-50 text-rose-800 border border-rose-300 font-bold'
                              : 'bg-stone-50 text-stone-500 border border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          {product.stockStatus === 'out_of_stock' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                          )}
                          <span>{t.outOfStock}</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* 15. MERCHANT CUSTOMER DEMAND INSIGHTS (Screenshot 16) */}
        {currentScreen === 'merchant_insights' && (
          <div className="flex-1 flex flex-col overflow-y-auto pb-24">
            <div className="p-4 bg-white border-b border-stone-200/60">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigateToMerchantTab('dashboard')}
                  className="h-8 w-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                    {t.trendsSubtitle}
                  </p>
                  <h2 className="text-base font-extrabold text-stone-900">{t.demandInsights}</h2>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Flame Local Demand Alert */}
              <div className="rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50/50 p-4 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900 mb-1.5">
                  <span className="text-base">🔥</span>
                  <span>{t.highDemandAlert}</span>
                </div>
                <h4 className="text-sm font-extrabold text-stone-900">
                  Shoppers near you are looking for: Coconut, Dhal, Green Chili
                </h4>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                  Stocking these three fresh items at competitive rates drives up to 3.4x more basket inclusions from Kandy shoppers.
                </p>
              </div>

              {/* Bar Chart: Most Searched Items This Week */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="text-xs font-bold text-stone-900">{t.mostSearched}</h4>
                    <p className="text-[10px] text-stone-400">Weekly Search Frequency in Your Area</p>
                  </div>
                  <span className="rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5">
                    LIVE TRENDS
                  </span>
                </div>

                <div className="space-y-3.5 pt-1">
                  {DEMO_SEARCH_TRENDS.map((trend) => {
                    const maxSearch = 1840;
                    const percent = Math.round((trend.searches / maxSearch) * 100);
                    return (
                      <div key={trend.name}>
                        <div className="flex justify-between items-center text-xs mb-1">
                          <span className="font-semibold text-stone-800 flex items-center gap-1.5">
                            <span>{trend.icon}</span>
                            <span>{trend.name}</span>
                          </span>
                          <span className="font-bold text-stone-900">{trend.searches} searches</span>
                        </div>
                        <div className="h-3 w-full bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-[#C85200] transition-all duration-500"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Top 5 Missed Opportunities */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-bold text-stone-400 tracking-wider uppercase mb-3">
                  {t.missedOpportunities}
                </p>

                <div className="flex items-start gap-3 p-2 rounded-xl bg-stone-50 border border-stone-200">
                  <div className="h-10 w-10 rounded-xl bg-rose-50 flex items-center justify-center text-2xl shrink-0">
                    🌶️
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start">
                      <h5 className="text-xs font-bold text-stone-900">Fresh Green Chillies</h5>
                      <span className="text-[11px] font-bold text-rose-700">980 searches</span>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Your price (LKR 450) is 7% above Kandy Central Market average.
                    </p>
                    <button
                      onClick={() => {
                        setMerchantProducts((prev) =>
                          prev.map((p) => (p.name.includes('Chillies') ? { ...p, price: 410, lastUpdated: 'Just now' } : p))
                        );
                        showToast('Adjusted Green Chillies to competitive rate LKR 410 / kg');
                      }}
                      className="mt-2 text-xs font-bold text-[#C85200] hover:underline"
                    >
                      Adjust Price to LKR 410 →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 16. BOTTOM NAVIGATION BARS */}

        {/* Shopper Bottom Nav (Always accessible across shopper views) */}
        {role === 'shopper' &&
          currentScreen !== 'splash' &&
          currentScreen !== 'role_select' &&
          currentScreen !== 'login' &&
          currentScreen !== 'signup' && (() => {
            const isOptimizationFlow =
              currentScreen === 'shopper_preferences' ||
              currentScreen === 'shopper_recommendation' ||
              currentScreen === 'shopper_why_recommended' ||
              currentScreen === 'shopper_community_update';
            const effectiveTab = isOptimizationFlow ? 'basket' : shopperTab;

            return (
              <div className="absolute bottom-0 left-0 right-0 bg-white border-t border-stone-200 py-2 px-3 flex justify-around items-center z-40 shadow-lg">
                <button
                  onClick={() => navigateToShopperTab('home')}
                  className={`flex flex-col items-center gap-0.5 transition ${
                    effectiveTab === 'home' ? 'text-[#C85200]' : 'text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <Home className="h-5 w-5" />
                  <span className="text-[10px] font-bold uppercase">{t.home}</span>
                </button>

                <button
                  onClick={() => navigateToShopperTab('clearance')}
                  className={`flex flex-col items-center gap-0.5 transition ${
                    effectiveTab === 'clearance' ? 'text-[#C85200]' : 'text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <Tag className="h-5 w-5" />
                  <span className="text-[10px] font-bold uppercase">{t.clearance}</span>
                </button>

                <button
                  onClick={() => navigateToShopperTab('list')}
                  className={`flex flex-col items-center gap-0.5 transition relative ${
                    effectiveTab === 'list' ? 'text-[#C85200]' : 'text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <div className="relative">
                    <span className="text-xl">📝</span>
                    {groceryList.length > 0 && (
                      <span className="absolute -top-1 -right-2 h-4 w-4 rounded-full bg-[#C85200] text-white text-[9px] font-extrabold flex items-center justify-center">
                        {groceryList.length}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold uppercase">{t.myList}</span>
                </button>

                <button
                  onClick={() => navigateToShopperTab('basket')}
                  className={`flex flex-col items-center gap-0.5 transition ${
                    effectiveTab === 'basket' ? 'text-[#C85200]' : 'text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <ShoppingCart className="h-5 w-5" />
                  <span className="text-[10px] font-bold uppercase">{t.basket}</span>
                </button>

                <button
                  onClick={() => navigateToShopperTab('profile')}
                  className={`flex flex-col items-center gap-0.5 transition ${
                    effectiveTab === 'profile' ? 'text-[#C85200]' : 'text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <Settings className="h-5 w-5" />
                  <span className="text-[10px] font-bold uppercase">{t.profile}</span>
                </button>
              </div>
            );
          })()}

        {/* Merchant Bottom Nav (Screenshot 13, 14, 15, 16) */}
        {role === 'merchant' &&
          currentScreen !== 'splash' &&
          currentScreen !== 'role_select' &&
          currentScreen !== 'login' &&
          currentScreen !== 'signup' && (
            <div className="absolute bottom-0 left-0 right-0 bg-white border-t border-stone-200 py-2 px-3 flex justify-around items-center z-40 shadow-lg">
              <button
                onClick={() => navigateToMerchantTab('dashboard')}
                className={`flex flex-col items-center gap-0.5 transition ${
                  merchantTab === 'dashboard' ? 'text-amber-700' : 'text-stone-400 hover:text-stone-600'
                }`}
              >
                <span className="text-lg">🏪</span>
                <span className="text-[10px] font-bold uppercase">{t.dashboard}</span>
              </button>

              <button
                onClick={() => navigateToMerchantTab('prices')}
                className={`flex flex-col items-center gap-0.5 transition ${
                  merchantTab === 'prices' ? 'text-amber-700' : 'text-stone-400 hover:text-stone-600'
                }`}
              >
                <Tag className="h-5 w-5" />
                <span className="text-[10px] font-bold uppercase">{t.prices}</span>
              </button>

              <button
                onClick={() => navigateToMerchantTab('stock')}
                className={`flex flex-col items-center gap-0.5 transition ${
                  merchantTab === 'stock' ? 'text-amber-700' : 'text-stone-400 hover:text-stone-600'
                }`}
              >
                <Package className="h-5 w-5" />
                <span className="text-[10px] font-bold uppercase">{t.stock}</span>
              </button>

              <button
                onClick={() => navigateToMerchantTab('insights')}
                className={`flex flex-col items-center gap-0.5 transition ${
                  merchantTab === 'insights' ? 'text-amber-700' : 'text-stone-400 hover:text-stone-600'
                }`}
              >
                <Lightbulb className="h-5 w-5" />
                <span className="text-[10px] font-bold uppercase">{t.insights}</span>
              </button>
            </div>
          )}

        {/* MODALS */}

        {/* Instagram-style Story Viewer Modal */}
        {selectedStory && (
          <StoryViewerModal
            story={selectedStory}
            onClose={() => setSelectedStory(null)}
            onAddToList={(title) => {
              handleAddItem(title);
              showToast(`Added ${title} from fresh arrival story!`);
            }}
          />
        )}

        {/* Camera / Mic Assistant Modal (Real Gemini AI + User Confirmation) */}
        {scannerType && (
          <ScannerModal
            type={scannerType}
            language={language}
            merchantProducts={merchantProducts}
            onClose={() => setScannerType(null)}
            onItemsDetected={(items) => {
              handleAddConfirmedScannerItems(items);
            }}
            onOpenReceiptPriceReview={(payload) => {
              setReceiptReviewPayload(payload);
            }}
          />
        )}

        {/* Merchant Broadcast Fresh Stock Modal */}
        {isBroadcastOpen && (
          <BroadcastStoryModal
            onClose={() => setIsBroadcastOpen(false)}
            onBroadcast={(storyData) => {
              const newStory: FreshArrivalStory = {
                id: `story-${Date.now()}`,
                title: storyData.title,
                vendor: merchantShopName,
                timeAgo: 'Just now',
                description: storyData.desc,
                icon: storyData.icon,
                verifiedRate: storyData.rate,
                badge: storyData.isFlier ? 'Special Flier' : 'Live Broadcast',
                imageUrl: storyData.imageUrl,
                isFlier: storyData.isFlier,
              };
              setActiveStoryList((prev) => [newStory, ...prev]);
              showToast(
                storyData.isFlier
                  ? 'Promotional flier broadcast live to neighborhood shoppers!'
                  : 'Broadcast published live to neighborhood shoppers!'
              );
            }}
          />
        )}

        {/* Merchant Add Product Modal */}
        {isAddProductOpen && (
          <AddProductModal
            onClose={() => setIsAddProductOpen(false)}
            onAdd={(newProd) => {
              const enriched: MerchantProduct = {
                ...newProd,
                source: firebaseUser ? 'merchant_verified' : 'demo_baseline',
                ownerUid: firebaseUser?.uid,
                updatedAtIso: new Date().toISOString(),
              };
              setMerchantProducts((prev) => [enriched, ...prev]);
              if (firebaseUser) {
                void saveMerchantProductToFirestore(firebaseUser.uid, merchantShopName, enriched);
                showToast(`Added "${newProd.name}" & synced to Firestore!`);
              } else {
                showToast(`Added "${newProd.name}" to local catalog (sign in to persist).`);
              }
            }}
          />
        )}

        {/* Shopper Edit Recognized Match Modal */}
        {editingMatchItem && (
          <EditMatchModal
            item={editingMatchItem}
            onClose={() => setEditingMatchItem(null)}
            onSave={(updated) => {
              setGroceryList((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
              if (firebaseUser) {
                void upsertShoppingListItem(firebaseUser.uid, updated);
              }
              showToast(`Confirmed "${updated.name}" (${updated.quantity} ${updated.unit})!`);
            }}
          />
        )}

        {/* Live Route Navigation Guidance Modal */}
        <RouteNavigationModal
          isOpen={isRouteModalOpen}
          onClose={() => setIsRouteModalOpen(false)}
          storeName={activeRouteStore}
          originLocation={originLocation}
          destinationLocation={destinationLocation}
          transportMode={transportMode}
          plan={selectedPlanForDetails || liveEngineResult.recommendedPlan}
          storeParkingOverrides={storeParkingOverrides}
          onMarkArrived={() => {
            setIsRouteModalOpen(false);
            setCurrentScreen('shopper_community_update');
          }}
        />

        {/* Merchant / Manual CSV Shop Price Importer Modal */}
        <CsvPriceImportModal
          isOpen={isCsvImportOpen}
          onClose={() => setIsCsvImportOpen(false)}
          knownStores={liveEngineResult.mergedStores}
          defaultSource={role === 'merchant' ? 'merchant_reported' : 'community_reported'}
          isSignedIn={Boolean(firebaseUser)}
          onConfirmImport={handleConfirmCsvPriceImport}
        />

        {/* AI Receipt Price Review & Mandatory Confirmation Modal */}
        {receiptReviewPayload && (
          <ReceiptPriceReviewModal
            isOpen={Boolean(receiptReviewPayload)}
            onClose={() => setReceiptReviewPayload(null)}
            receiptStoreName={receiptReviewPayload.receiptStoreName}
            receiptDate={receiptReviewPayload.receiptDate}
            extractedItems={receiptReviewPayload.items}
            knownStores={liveEngineResult.mergedStores}
            isSignedIn={Boolean(firebaseUser)}
            onConfirmSubmit={handleConfirmReceiptPriceSubmission}
          />
        )}

        {/* Supplier Profile & OpenStreetMap Collection Point Registration Modal */}
        {isSupplierModalOpen && (
          <SupplierRegistrationModal
            existingProfile={editingSupplier}
            isSignedIn={Boolean(firebaseUser)}
            onClose={() => {
              setIsSupplierModalOpen(false);
              setEditingSupplier(null);
            }}
            onSave={handleSaveSupplierProfile}
          />
        )}
      </div>
    </div>
  );
}
