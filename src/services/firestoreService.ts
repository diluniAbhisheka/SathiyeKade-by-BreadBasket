import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CommunityUpdateReport,
  GroceryItem,
  MerchantProduct,
  MerchantProfile,
  ParkingType,
  ShopPriceRecord,
  StoreParkingInfo,
  SupplierProfile,
  SupplierType,
  TransportMode,
  UserRole,
} from '../types';

export interface PersistedUserPreferences {
  role: UserRole;
  displayName: string;
  originLocation: string;
  transportMode: TransportMode;
  timeLimit: '20 min' | '45 min' | 'No rush';
  underBudgetToggle: boolean;
  selectedPriorities: string[];
}

function formatRelativeTime(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toMillis !== 'function') return 'Just now';
  const diffMin = Math.max(0, Math.round((Date.now() - ts.toMillis()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHrs = Math.round(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  return `${Math.round(diffHrs / 24)}d ago`;
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  return cleaned || `doc_${Date.now()}`;
}

// =========================================================================
// 1. Private User Preferences (/users/{uid})
// =========================================================================
export async function loadUserPreferences(uid: string): Promise<PersistedUserPreferences | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      role: d.role === 'merchant' ? 'merchant' : 'shopper',
      displayName: typeof d.displayName === 'string' ? d.displayName : 'Shopper',
      originLocation: typeof d.originLocation === 'string' ? d.originLocation : 'Kandy City Centre',
      transportMode:
        d.transportMode === 'tuktuk' || d.transportMode === 'walk' ? d.transportMode : 'car',
      timeLimit:
        d.timeLimit === '20 min' || d.timeLimit === 'No rush' ? d.timeLimit : '45 min',
      underBudgetToggle: Boolean(d.underBudgetToggle),
      selectedPriorities: Array.isArray(d.selectedPriorities) ? d.selectedPriorities : ['time', 'money'],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

export async function saveUserPreferences(
  uid: string,
  prefs: PersistedUserPreferences
): Promise<boolean> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        role: prefs.role,
        displayName: prefs.displayName.trim().slice(0, 80) || 'Shopper',
        originLocation: prefs.originLocation.slice(0, 80),
        transportMode: prefs.transportMode,
        timeLimit: prefs.timeLimit,
        underBudgetToggle: prefs.underBudgetToggle,
        selectedPriorities: prefs.selectedPriorities.slice(0, 10),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        role: prefs.role,
        displayName: prefs.displayName.trim().slice(0, 80) || 'Shopper',
        originLocation: prefs.originLocation.slice(0, 80),
        transportMode: prefs.transportMode,
        timeLimit: prefs.timeLimit,
        underBudgetToggle: prefs.underBudgetToggle,
        selectedPriorities: prefs.selectedPriorities.slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

// =========================================================================
// 2. Merchant Authorization Profile (/merchantProfiles/{uid})
// =========================================================================
export async function ensureMerchantProfile(
  uid: string,
  shopName: string,
  placeId?: string
): Promise<MerchantProfile | null> {
  const path = `merchantProfiles/${uid}`;
  try {
    const ref = doc(db, 'merchantProfiles', uid);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const d = existing.data();
      return {
        uid,
        shopName: String(d.shopName || shopName),
        placeId: typeof d.placeId === 'string' ? d.placeId : undefined,
        verifiedMerchant: Boolean(d.verifiedMerchant),
        role: 'merchant',
      };
    }
    const payload: Record<string, unknown> = {
      uid,
      shopName: shopName.trim().slice(0, 120) || "Kamal's Kade",
      role: 'merchant',
      verifiedMerchant: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (placeId && placeId.trim()) {
      payload.placeId = placeId.trim().slice(0, 128);
    }
    await setDoc(ref, payload);
    return {
      uid,
      shopName: String(payload.shopName),
      placeId: typeof payload.placeId === 'string' ? payload.placeId : undefined,
      verifiedMerchant: false,
      role: 'merchant',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return null;
  }
}

// =========================================================================
// 3. Normalized Shop Prices (/shopPrices/{priceId}) & Receipt Submissions
// =========================================================================
export async function loadShopPrices(): Promise<ShopPriceRecord[]> {
  const path = 'shopPrices';
  try {
    const q = query(collection(db, 'shopPrices'), orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const updatedTs = data.updatedAt as Timestamp | undefined;
      return {
        id: d.id,
        shopId: String(data.shopId || ''),
        placeId: typeof data.placeId === 'string' ? data.placeId : undefined,
        shopLabel: String(data.shopLabel || 'Kandy Shop'),
        catalogId: String(data.catalogId || ''),
        productName: String(data.productName || ''),
        packagePriceLkr: Number(data.packagePriceLkr) || 0,
        packageSizeValue: Number(data.packageSizeValue) || 1,
        packageSizeUnit: String(data.packageSizeUnit || 'kg'),
        pricePerBaseUnit: Number(data.pricePerBaseUnit) || 0,
        basePriceUnit: data.basePriceUnit || 'kg',
        stockStatus:
          data.stockStatus === 'low_stock' || data.stockStatus === 'out_of_stock'
            ? data.stockStatus
            : 'in_stock',
        source:
          data.source === 'verified' ||
          data.source === 'merchant_reported' ||
          data.source === 'community_reported'
            ? data.source
            : 'community_reported',
        submittedByUid: typeof data.submittedByUid === 'string' ? data.submittedByUid : undefined,
        userConfirmed: Boolean(data.userConfirmed),
        updatedAtIso:
          updatedTs && typeof updatedTs.toDate === 'function'
            ? updatedTs.toDate().toISOString()
            : undefined,
        updatedAtLabel: formatRelativeTime(updatedTs),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveShopPriceRecord(
  uid: string,
  record: Omit<ShopPriceRecord, 'id' | 'updatedAtLabel' | 'submittedByUid'>
): Promise<ShopPriceRecord | null> {
  if (!record.userConfirmed) {
    return null;
  }
  const docId = sanitizeDocId(`${record.shopId}_${record.catalogId}_${uid.slice(0, 8)}`);
  const path = `shopPrices/${docId}`;
  try {
    const ref = doc(db, 'shopPrices', docId);
    const existing = await getDoc(ref);

    const basePayload: Record<string, unknown> = {
      shopLabel: record.shopLabel.trim().slice(0, 120),
      productName: record.productName.trim().slice(0, 120),
      packagePriceLkr: Math.max(0.5, Math.min(500000, Number(record.packagePriceLkr))),
      packageSizeValue: Math.max(0.01, Math.min(10000, Number(record.packageSizeValue))),
      packageSizeUnit: record.packageSizeUnit.trim().slice(0, 30),
      pricePerBaseUnit: Math.max(0.5, Math.min(500000, Number(record.pricePerBaseUnit))),
      basePriceUnit: record.basePriceUnit,
      stockStatus: record.stockStatus,
      source: record.source,
      userConfirmed: true,
      updatedAt: serverTimestamp(),
    };
    if (record.placeId && record.placeId.trim()) {
      basePayload.placeId = record.placeId.trim().slice(0, 128);
    }

    if (existing.exists()) {
      await updateDoc(ref, basePayload);
    } else {
      await setDoc(ref, {
        ...basePayload,
        shopId: record.shopId.trim().slice(0, 128),
        catalogId: record.catalogId.trim().slice(0, 80),
        submittedByUid: uid,
        createdAt: serverTimestamp(),
      });
    }

    return {
      ...record,
      id: docId,
      submittedByUid: uid,
      updatedAtIso: new Date().toISOString(),
      updatedAtLabel: 'Just now',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return null;
  }
}

export async function recordReceiptSubmissionAudit(
  uid: string,
  params: {
    shopId: string;
    placeId?: string;
    shopLabel: string;
    receiptDate?: string;
    itemCount: number;
  }
): Promise<boolean> {
  const docId = sanitizeDocId(`rcpt_${uid.slice(0, 8)}_${Date.now()}`);
  const path = `receiptSubmissions/${docId}`;
  try {
    const payload: Record<string, unknown> = {
      shopId: params.shopId.trim().slice(0, 128),
      shopLabel: params.shopLabel.trim().slice(0, 120),
      itemCount: Math.max(1, Math.min(40, Math.round(params.itemCount))),
      userConfirmed: true,
      source: 'community_reported',
      authorUid: uid,
      createdAt: serverTimestamp(),
    };
    if (params.placeId && params.placeId.trim()) {
      payload.placeId = params.placeId.trim().slice(0, 128);
    }
    if (params.receiptDate && params.receiptDate.trim()) {
      payload.receiptDate = params.receiptDate.trim().slice(0, 40);
    }
    await setDoc(doc(db, 'receiptSubmissions', docId), payload);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    return false;
  }
}

// =========================================================================
// 4. Private Shopping List (/users/{uid}/shoppingList/{itemId})
// =========================================================================
export async function loadUserShoppingList(uid: string): Promise<GroceryItem[]> {
  const path = `users/${uid}/shoppingList`;
  try {
    const q = query(
      collection(db, 'users', uid, 'shoppingList'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        catalogId: typeof data.catalogId === 'string' ? data.catalogId : undefined,
        name: String(data.name || ''),
        category: String(data.category || 'Fresh Produce'),
        unit: String(data.unit || 'pcs'),
        quantity: Number(data.quantity) || 1,
        normalizedBaseQty:
          typeof data.normalizedBaseQty === 'number' ? data.normalizedBaseQty : undefined,
        priceUnit: data.priceUnit,
        inputRaw: typeof data.inputRaw === 'string' ? data.inputRaw : undefined,
        icon: String(data.icon || '🛒'),
        matchConfidence: data.matchConfidence,
        needsConfirmation: Boolean(data.needsConfirmation),
        matchReason: typeof data.matchReason === 'string' ? data.matchReason : undefined,
        source: data.source || 'manual',
        updatedAtIso:
          data.updatedAt && typeof data.updatedAt.toDate === 'function'
            ? data.updatedAt.toDate().toISOString()
            : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function upsertShoppingListItem(uid: string, item: GroceryItem): Promise<boolean> {
  const docId = sanitizeDocId(item.id);
  const path = `users/${uid}/shoppingList/${docId}`;
  try {
    const ref = doc(db, 'users', uid, 'shoppingList', docId);
    const existing = await getDoc(ref);
    const basePayload: Record<string, unknown> = {
      name: item.name.slice(0, 120),
      category: item.category.slice(0, 60),
      unit: item.unit.slice(0, 30),
      quantity: Math.max(0.1, Math.min(500, Number(item.quantity) || 1)),
      icon: item.icon.slice(0, 16) || '🛒',
      source: item.source || 'manual',
      updatedAt: serverTimestamp(),
    };
    if (item.catalogId) basePayload.catalogId = item.catalogId.slice(0, 80);
    if (item.normalizedBaseQty) {
      basePayload.normalizedBaseQty = Math.max(0.05, Math.min(2000, item.normalizedBaseQty));
    }
    if (item.priceUnit) basePayload.priceUnit = item.priceUnit;
    if (item.inputRaw) basePayload.inputRaw = item.inputRaw.slice(0, 160);
    if (item.matchConfidence) basePayload.matchConfidence = item.matchConfidence;
    if (typeof item.needsConfirmation === 'boolean') {
      basePayload.needsConfirmation = item.needsConfirmation;
    }
    if (item.matchReason) basePayload.matchReason = item.matchReason.slice(0, 220);

    if (existing.exists()) {
      await updateDoc(ref, basePayload);
    } else {
      await setDoc(ref, {
        ...basePayload,
        ownerUid: uid,
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteShoppingListItem(uid: string, itemId: string): Promise<boolean> {
  const docId = sanitizeDocId(itemId);
  const path = `users/${uid}/shoppingList/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'shoppingList', docId));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
    return false;
  }
}

// =========================================================================
// 5. Public Merchant Products, Price Updates & Stock Reports
// =========================================================================
export async function loadPublicMerchantProducts(): Promise<MerchantProduct[]> {
  const path = 'merchantProducts';
  try {
    const q = query(collection(db, 'merchantProducts'), orderBy('updatedAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const updatedTs = data.updatedAt as Timestamp | undefined;
      return {
        id: d.id,
        name: String(data.name || ''),
        category: String(data.category || 'Fresh Produce'),
        price: Number(data.price) || 0,
        unit: String(data.unit || 'per kg'),
        lastUpdated: formatRelativeTime(updatedTs),
        stockCount: Number(data.stockCount) || 0,
        stockStatus:
          data.stockStatus === 'low_stock' || data.stockStatus === 'out_of_stock'
            ? data.stockStatus
            : 'in_stock',
        icon: String(data.icon || '🛒'),
        source: 'merchant_reported',
        ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
        placeId: typeof data.placeId === 'string' ? data.placeId : undefined,
        updatedAtIso:
          updatedTs && typeof updatedTs.toDate === 'function'
            ? updatedTs.toDate().toISOString()
            : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveMerchantProductToFirestore(
  uid: string,
  shopName: string,
  product: MerchantProduct
): Promise<boolean> {
  const docId = sanitizeDocId(product.id);
  const path = `merchantProducts/${docId}`;
  try {
    // Ensure merchant authorization profile exists before writing
    await ensureMerchantProfile(uid, shopName, product.placeId);
    const ref = doc(db, 'merchantProducts', docId);
    const existing = await getDoc(ref);
    const payload: Record<string, unknown> = {
      shopName: shopName.trim().slice(0, 100) || "Kamal's Kade",
      name: product.name.trim().slice(0, 120),
      category: product.category.trim().slice(0, 60),
      price: Math.max(1, Math.min(500000, Number(product.price) || 1)),
      unit: product.unit.trim().slice(0, 30) || 'per kg',
      stockCount: Math.max(0, Math.min(100000, Math.round(Number(product.stockCount) || 0))),
      stockStatus: product.stockStatus,
      icon: (product.icon || '🛒').slice(0, 16),
      source: 'merchant_reported',
      updatedAt: serverTimestamp(),
    };
    if (product.placeId) {
      payload.placeId = product.placeId.slice(0, 128);
    }

    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerUid: uid,
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export async function recordPriceUpdateLog(
  uid: string,
  shopName: string,
  product: MerchantProduct,
  previousPrice: number,
  newPrice: number
): Promise<boolean> {
  const docId = sanitizeDocId(`pu_${product.id}_${Date.now()}`);
  const path = `priceUpdates/${docId}`;
  try {
    await ensureMerchantProfile(uid, shopName, product.placeId);
    await setDoc(doc(db, 'priceUpdates', docId), {
      productId: sanitizeDocId(product.id),
      productName: product.name.slice(0, 120),
      shopName: shopName.slice(0, 100),
      previousPrice: Math.max(0, Math.min(500000, previousPrice)),
      newPrice: Math.max(1, Math.min(500000, newPrice)),
      unit: product.unit.slice(0, 30),
      source: 'merchant_reported',
      authorUid: uid,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    return false;
  }
}

export async function recordStockReportLog(
  uid: string,
  shopName: string,
  product: MerchantProduct
): Promise<boolean> {
  const docId = sanitizeDocId(`sr_${product.id}_${Date.now()}`);
  const path = `stockReports/${docId}`;
  try {
    await setDoc(doc(db, 'stockReports', docId), {
      productId: sanitizeDocId(product.id),
      productName: product.name.slice(0, 120),
      shopName: shopName.slice(0, 100),
      stockStatus: product.stockStatus,
      stockCount: Math.max(0, Math.min(100000, Math.round(product.stockCount))),
      source: 'merchant_reported',
      authorUid: uid,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    return false;
  }
}

// =========================================================================
// 6. Community Feedback Reports (/communityReports)
// =========================================================================
export async function loadCommunityReports(): Promise<CommunityUpdateReport[]> {
  const path = 'communityReports';
  try {
    const q = query(collection(db, 'communityReports'), orderBy('createdAt', 'desc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdTs = data.createdAt as Timestamp | undefined;
      return {
        id: d.id,
        storeName: String(data.storeName || 'Kandy Store'),
        type: data.type || 'general',
        text: String(data.text || ''),
        author: String(data.authorLabel || 'Verified shopper'),
        timeAgo: formatRelativeTime(createdTs),
        helpfulCount: Number(data.helpfulCount) || 0,
        isHelpfulVoted: false,
        crowdRating: data.crowdRating,
        parkingRating: data.parkingRating,
        freshnessRating: data.freshnessRating,
        itemsFoundRating: data.itemsFoundRating,
        source: 'community_verified',
        authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
        createdAtIso:
          createdTs && typeof createdTs.toDate === 'function'
            ? createdTs.toDate().toISOString()
            : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function publishCommunityReport(
  uid: string,
  report: CommunityUpdateReport
): Promise<boolean> {
  const docId = sanitizeDocId(report.id || `rep_${Date.now()}`);
  const path = `communityReports/${docId}`;
  try {
    const payload: Record<string, unknown> = {
      storeName: report.storeName.slice(0, 120),
      type: report.type,
      text: report.text.slice(0, 280),
      authorLabel: (report.author || 'Verified shopper').slice(0, 50),
      helpfulCount: 0,
      source: 'community_verified',
      authorUid: uid,
      createdAt: serverTimestamp(),
    };
    if (report.crowdRating) payload.crowdRating = report.crowdRating;
    if (report.parkingRating) payload.parkingRating = report.parkingRating;
    if (report.freshnessRating) payload.freshnessRating = report.freshnessRating;
    if (report.itemsFoundRating) payload.itemsFoundRating = report.itemsFoundRating;

    await setDoc(doc(db, 'communityReports', docId), payload);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    return false;
  }
}

// =========================================================================
// 7. Shop Parking Capacity Configs (/shopParking)
// =========================================================================
export async function loadShopParkingConfigs(): Promise<Record<string, StoreParkingInfo>> {
  const path = 'shopParking';
  try {
    const q = query(collection(db, 'shopParking'), limit(50));
    const snap = await getDocs(q);
    const out: Record<string, StoreParkingInfo> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      if (typeof data.shopName === 'string') {
        out[data.shopName] = {
          totalSpots: Number(data.totalSpots) || 0,
          parkingType: (data.parkingType as ParkingType) || 'open-air',
        };
      }
    });
    return out;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return {};
  }
}

export async function saveShopParkingConfig(
  uid: string,
  shopName: string,
  totalSpots: number,
  parkingType: ParkingType
): Promise<boolean> {
  const docId = sanitizeDocId(`shop_${shopName.toLowerCase()}`);
  const path = `shopParking/${docId}`;
  try {
    await ensureMerchantProfile(uid, shopName);
    const ref = doc(db, 'shopParking', docId);
    const existing = await getDoc(ref);
    const payload = {
      shopName: shopName.trim().slice(0, 120),
      totalSpots: Math.max(0, Math.min(500, Math.round(totalSpots))),
      parkingType,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerUid: uid,
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

// =========================================================================
// 8. Supplier Profiles & Collection Locations (/supplierProfiles)
//    Supports Supermarkets, Neighborhood Kades, Farmers & Home Gardeners
// =========================================================================
export async function loadSupplierProfiles(): Promise<SupplierProfile[]> {
  const path = 'supplierProfiles';
  try {
    const q = query(collection(db, 'supplierProfiles'), orderBy('updatedAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const updatedTs = data.updatedAt as Timestamp | undefined;
      const rawType = data.supplierType;
      const supplierType: SupplierType =
        rawType === 'supermarket' ||
        rawType === 'kade' ||
        rawType === 'farmer' ||
        rawType === 'home_gardener'
          ? rawType
          : 'kade';
      return {
        id: d.id,
        ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
        name: String(data.name || 'Kandy Supplier'),
        supplierType,
        zone: String(data.zone || 'Kandy City Centre'),
        collectionAddress: String(data.collectionAddress || 'Kandy, Sri Lanka'),
        collectionNotes:
          typeof data.collectionNotes === 'string' ? data.collectionNotes : undefined,
        location: {
          lat: typeof data.lat === 'number' ? data.lat : 7.2924,
          lng: typeof data.lng === 'number' ? data.lng : 80.6373,
        },
        openingHours: String(data.openingHours || '7:00 AM - 7:00 PM'),
        acceptsCard: Boolean(data.acceptsCard),
        parkingSpots: Number(data.parkingSpots) || 0,
        parkingType: (data.parkingType as ParkingType) || 'street',
        verifiedSupplier: Boolean(data.verifiedSupplier),
        source: 'supplier_registered',
        updatedAtIso:
          updatedTs && typeof updatedTs.toDate === 'function'
            ? updatedTs.toDate().toISOString()
            : undefined,
        updatedAtLabel: formatRelativeTime(updatedTs),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveSupplierProfile(
  uid: string,
  profile: Omit<SupplierProfile, 'id' | 'ownerUid' | 'verifiedSupplier' | 'source' | 'updatedAtLabel'> & {
    id?: string;
  }
): Promise<SupplierProfile | null> {
  const docId = sanitizeDocId(profile.id || `sup_${uid.slice(0, 8)}_${Date.now()}`);
  const path = `supplierProfiles/${docId}`;
  try {
    // Also ensure merchant authorization profile exists so this supplier can submit live prices
    await ensureMerchantProfile(uid, profile.name, docId);
    const ref = doc(db, 'supplierProfiles', docId);
    const existing = await getDoc(ref);

    const safeLat = Math.max(-90, Math.min(90, Number(profile.location.lat) || 7.2924));
    const safeLng = Math.max(-180, Math.min(180, Number(profile.location.lng) || 80.6373));

    const mutablePayload: Record<string, unknown> = {
      name: profile.name.trim().slice(0, 120) || 'Local Supplier',
      supplierType: profile.supplierType,
      zone: profile.zone.trim().slice(0, 80) || 'Kandy City Centre',
      collectionAddress: profile.collectionAddress.trim().slice(0, 180) || 'Kandy, Sri Lanka',
      lat: safeLat,
      lng: safeLng,
      openingHours: profile.openingHours.trim().slice(0, 100) || '7:00 AM - 7:00 PM',
      acceptsCard: Boolean(profile.acceptsCard),
      parkingSpots: Math.max(0, Math.min(500, Math.round(Number(profile.parkingSpots) || 0))),
      parkingType: profile.parkingType,
      updatedAt: serverTimestamp(),
    };
    if (profile.collectionNotes && profile.collectionNotes.trim()) {
      mutablePayload.collectionNotes = profile.collectionNotes.trim().slice(0, 240);
    }

    if (existing.exists()) {
      await updateDoc(ref, mutablePayload);
    } else {
      await setDoc(ref, {
        ...mutablePayload,
        ownerUid: uid,
        verifiedSupplier: false,
        source: 'supplier_registered',
        createdAt: serverTimestamp(),
      });
    }

    return {
      id: docId,
      ownerUid: uid,
      name: String(mutablePayload.name),
      supplierType: profile.supplierType,
      zone: String(mutablePayload.zone),
      collectionAddress: String(mutablePayload.collectionAddress),
      collectionNotes:
        typeof mutablePayload.collectionNotes === 'string'
          ? mutablePayload.collectionNotes
          : undefined,
      location: { lat: safeLat, lng: safeLng },
      openingHours: String(mutablePayload.openingHours),
      acceptsCard: Boolean(mutablePayload.acceptsCard),
      parkingSpots: Number(mutablePayload.parkingSpots),
      parkingType: profile.parkingType,
      verifiedSupplier: false,
      source: 'supplier_registered',
      updatedAtIso: new Date().toISOString(),
      updatedAtLabel: 'Just now',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return null;
  }
}

export async function deleteSupplierProfile(supplierId: string): Promise<boolean> {
  const docId = sanitizeDocId(supplierId);
  const path = `supplierProfiles/${docId}`;
  try {
    await deleteDoc(doc(db, 'supplierProfiles', docId));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
    return false;
  }
}
