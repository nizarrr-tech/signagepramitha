const DB_NAME = 'signage_player_db';
const DB_VERSION = 1;
const STORE_BOOTSTRAP = 'bootstrap';
const STORE_POP = 'proofOfPlayQueue';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BOOTSTRAP)) {
        db.createObjectStore(STORE_BOOTSTRAP);
      }
      if (!db.objectStoreNames.contains(STORE_POP)) {
        db.createObjectStore(STORE_POP, { keyPath: 'eventId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveBootstrapCache(data: any): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BOOTSTRAP, 'readwrite');
      tx.objectStore(STORE_BOOTSTRAP).put(data, 'latest');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function loadBootstrapCache(): Promise<any | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BOOTSTRAP, 'readonly');
      const req = tx.objectStore(STORE_BOOTSTRAP).get('latest');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export interface QueuedPopEvent {
  eventId: string;
  placementId?: string;
  creativeId?: string;
  playlistItemId?: string;
  zoneId?: string;
  playedAt: string;
  durationSec: number;
}

export async function enqueueProofOfPlay(ev: QueuedPopEvent): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_POP, 'readwrite');
      tx.objectStore(STORE_POP).put(ev);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function readQueuedProofOfPlay(limit = 50): Promise<QueuedPopEvent[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_POP, 'readonly');
      const req = tx.objectStore(STORE_POP).getAll(undefined, limit);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function removeQueuedProofOfPlay(eventIds: string[]): Promise<void> {
  if (!eventIds.length) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_POP, 'readwrite');
      const store = tx.objectStore(STORE_POP);
      for (const id of eventIds) store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}
