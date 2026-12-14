import {
  Category,
  Market,
  Product,
  ProductOffer,
  Seller,
  ShoppingList,
} from '../types';

export const OFFLINE_DB_NAME = 'marketmate_calabar_offline_v1';
export const OFFLINE_DB_VERSION = 1;

export const OFFLINE_STORES = {
  markets: 'markets',
  categories: 'categories',
  sellers: 'sellers',
  products: 'products',
  offers: 'offers',
  shoppingLists: 'shoppingLists',
  meta: 'meta',
} as const;

export interface OfflineCacheMeta {
  key: 'snapshot';
  lastSyncedAt: string;
  marketCount: number;
  productCount: number;
  offerCount: number;
  sellerCount: number;
  shoppingListCount: number;
  estimatedBytes: number;
  storageEngine: 'IndexedDB' | 'Unavailable';
}

export interface OfflineCacheSnapshot {
  markets: Market[];
  categories: Category[];
  sellers: Seller[];
  products: Product[];
  offers: ProductOffer[];
  shoppingLists: ShoppingList[];
  meta: OfflineCacheMeta;
}

export interface OfflineCacheInput {
  markets: Market[];
  categories: Category[];
  sellers: Seller[];
  products: Product[];
  offers: ProductOffer[];
  shoppingLists: ShoppingList[];
}

export function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

/**
 * Pure helper estimating serialized byte footprint of the offline Calabar snapshot.
 */
export function estimateSnapshotBytes(input: OfflineCacheInput): number {
  try {
    const serialized = JSON.stringify(input);
    return new TextEncoder().encode(serialized).length;
  } catch {
    return 0;
  }
}

/**
 * Pure helper constructing a structured snapshot + metadata ready for IndexedDB stores.
 */
export function buildOfflineCacheSnapshot(
  input: OfflineCacheInput,
  syncedAt = new Date().toISOString(),
  storageEngine: OfflineCacheMeta['storageEngine'] = 'IndexedDB'
): OfflineCacheSnapshot {
  return {
    markets: input.markets,
    categories: input.categories,
    sellers: input.sellers,
    products: input.products,
    offers: input.offers,
    shoppingLists: input.shoppingLists,
    meta: {
      key: 'snapshot',
      lastSyncedAt: syncedAt,
      marketCount: input.markets.length,
      productCount: input.products.length,
      offerCount: input.offers.length,
      sellerCount: input.sellers.length,
      shoppingListCount: input.shoppingLists.length,
      estimatedBytes: estimateSnapshotBytes(input),
      storageEngine,
    },
  };
}

/**
 * Pure helper merging cached IndexedDB records into current app state safely.
 * Only replaces collections that contain valid cached entries so defaults are never wiped out.
 */
export function mergeCachedMarketData<T extends OfflineCacheInput>(
  current: T,
  cached: Partial<OfflineCacheSnapshot> | null
): T {
  if (!cached) return current;
  return {
    ...current,
    markets: Array.isArray(cached.markets) && cached.markets.length > 0 ? cached.markets : current.markets,
    categories:
      Array.isArray(cached.categories) && cached.categories.length > 0
        ? cached.categories
        : current.categories,
    sellers: Array.isArray(cached.sellers) && cached.sellers.length > 0 ? cached.sellers : current.sellers,
    products:
      Array.isArray(cached.products) && cached.products.length > 0 ? cached.products : current.products,
    offers: Array.isArray(cached.offers) && cached.offers.length > 0 ? cached.offers : current.offers,
    shoppingLists:
      Array.isArray(cached.shoppingLists) && cached.shoppingLists.length > 0
        ? cached.shoppingLists
        : current.shoppingLists,
  };
}

export function formatCacheSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function openOfflineDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDBAvailable()) {
      reject(new Error('IndexedDB is not available in this browser environment.'));
      return;
    }

    const request = window.indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(OFFLINE_STORES.markets)) {
        db.createObjectStore(OFFLINE_STORES.markets, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(OFFLINE_STORES.categories)) {
        db.createObjectStore(OFFLINE_STORES.categories, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(OFFLINE_STORES.sellers)) {
        const sellerStore = db.createObjectStore(OFFLINE_STORES.sellers, { keyPath: 'id' });
        sellerStore.createIndex('by_market', 'marketId', { unique: false });
      }
      if (!db.objectStoreNames.contains(OFFLINE_STORES.products)) {
        const productStore = db.createObjectStore(OFFLINE_STORES.products, { keyPath: 'id' });
        productStore.createIndex('by_category', 'categoryId', { unique: false });
      }
      if (!db.objectStoreNames.contains(OFFLINE_STORES.offers)) {
        const offerStore = db.createObjectStore(OFFLINE_STORES.offers, { keyPath: 'id' });
        offerStore.createIndex('by_product', 'productId', { unique: false });
        offerStore.createIndex('by_market', 'marketId', { unique: false });
        offerStore.createIndex('by_seller', 'sellerId', { unique: false });
      }
      if (!db.objectStoreNames.contains(OFFLINE_STORES.shoppingLists)) {
        db.createObjectStore(OFFLINE_STORES.shoppingLists, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(OFFLINE_STORES.meta)) {
        db.createObjectStore(OFFLINE_STORES.meta, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB cache.'));
  });
}

function readAllFromStore<T>(store: IDBObjectStore): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error(`Failed reading store ${store.name}`));
  });
}

function readOneFromStore<T>(store: IDBObjectStore, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error(`Failed reading key from ${store.name}`));
  });
}

/**
 * Persists Calabar markets, products, seller prices/offers, and shopping lists atomically in IndexedDB.
 */
export async function saveOfflineCacheToIDB(
  input: OfflineCacheInput
): Promise<OfflineCacheMeta> {
  const snapshot = buildOfflineCacheSnapshot(
    input,
    new Date().toISOString(),
    isIndexedDBAvailable() ? 'IndexedDB' : 'Unavailable'
  );

  if (!isIndexedDBAvailable()) {
    return snapshot.meta;
  }

  const db = await openOfflineDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const storeNames = Object.values(OFFLINE_STORES);
      const tx = db.transaction(storeNames, 'readwrite');

      const writeCollection = <T,>(storeName: string, items: T[]) => {
        const store = tx.objectStore(storeName);
        store.clear();
        for (const item of items) {
          store.put(item);
        }
      };

      writeCollection(OFFLINE_STORES.markets, snapshot.markets);
      writeCollection(OFFLINE_STORES.categories, snapshot.categories);
      writeCollection(OFFLINE_STORES.sellers, snapshot.sellers);
      writeCollection(OFFLINE_STORES.products, snapshot.products);
      writeCollection(OFFLINE_STORES.offers, snapshot.offers);
      writeCollection(OFFLINE_STORES.shoppingLists, snapshot.shoppingLists);

      const metaStore = tx.objectStore(OFFLINE_STORES.meta);
      metaStore.put(snapshot.meta);

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write transaction failed.'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write transaction aborted.'));
    });

    return snapshot.meta;
  } finally {
    db.close();
  }
}

/**
 * Loads cached Calabar markets, prices/offers, products, and shopping lists from IndexedDB.
 */
export async function loadOfflineCacheFromIDB(): Promise<OfflineCacheSnapshot | null> {
  if (!isIndexedDBAvailable()) return null;

  const db = await openOfflineDB();
  try {
    const storeNames = Object.values(OFFLINE_STORES);
    const tx = db.transaction(storeNames, 'readonly');

    const [markets, categories, sellers, products, offers, shoppingLists, meta] = await Promise.all([
      readAllFromStore<Market>(tx.objectStore(OFFLINE_STORES.markets)),
      readAllFromStore<Category>(tx.objectStore(OFFLINE_STORES.categories)),
      readAllFromStore<Seller>(tx.objectStore(OFFLINE_STORES.sellers)),
      readAllFromStore<Product>(tx.objectStore(OFFLINE_STORES.products)),
      readAllFromStore<ProductOffer>(tx.objectStore(OFFLINE_STORES.offers)),
      readAllFromStore<ShoppingList>(tx.objectStore(OFFLINE_STORES.shoppingLists)),
      readOneFromStore<OfflineCacheMeta>(tx.objectStore(OFFLINE_STORES.meta), 'snapshot'),
    ]);

    if (!meta || (offers.length === 0 && shoppingLists.length === 0)) {
      return null;
    }

    return {
      markets,
      categories,
      sellers,
      products,
      offers,
      shoppingLists,
      meta,
    };
  } finally {
    db.close();
  }
}

/**
 * Clears all IndexedDB offline stores cleanly.
 */
export async function clearOfflineCacheInIDB(): Promise<void> {
  if (!isIndexedDBAvailable()) return;

  const db = await openOfflineDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const storeNames = Object.values(OFFLINE_STORES);
      const tx = db.transaction(storeNames, 'readwrite');
      for (const name of storeNames) {
        tx.objectStore(name).clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear IndexedDB offline cache.'));
    });
  } finally {
    db.close();
  }
}
