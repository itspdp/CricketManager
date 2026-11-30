const DB_NAME = 'cricpulse_offline_v1';
const STORE_NAME = 'pending_balls';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'queue_id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineBall(matchId, ballPayload) {
  const db = await openDb(); if (!db) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).add({ match_id: matchId, payload: ballPayload, queued_at: new Date().toISOString() });
    tx.oncomplete = () => resolve(true); tx.onerror = () => reject(tx.error);
  });
}

export async function listOfflineBalls() {
  const db = await openDb(); if (!db) return [];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result || []); req.onerror = () => reject(req.error);
  });
}

export async function removeOfflineBall(queueId) {
  const db = await openDb(); if (!db) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(queueId);
    tx.oncomplete = () => resolve(true); tx.onerror = () => reject(tx.error);
  });
}
