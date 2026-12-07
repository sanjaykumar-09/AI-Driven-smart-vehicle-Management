/* ============================================================
   SmartGuard AI Agent — IndexedDB Wrapper
   ============================================================ */

const DB_NAME = 'smartguard_db';
const DB_VERSION = 1;

const STORES = {
  TRIPS: 'trips',
  EVENTS: 'events',
  SENSOR_HISTORY: 'sensor_history',
  HAZARDS: 'hazards',
  MAINTENANCE: 'maintenance',
  ALERTS: 'alerts'
};

let dbInstance = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (dbInstance) return resolve(dbInstance);

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const db = e.target.result;

      // Trips store
      if (!db.objectStoreNames.contains(STORES.TRIPS)) {
        const tripStore = db.createObjectStore(STORES.TRIPS, { keyPath: 'id', autoIncrement: true });
        tripStore.createIndex('startTime', 'startTime');
        tripStore.createIndex('vehicleId', 'vehicleId');
      }

      // Events store
      if (!db.objectStoreNames.contains(STORES.EVENTS)) {
        const eventStore = db.createObjectStore(STORES.EVENTS, { keyPath: 'id', autoIncrement: true });
        eventStore.createIndex('timestamp', 'timestamp');
        eventStore.createIndex('type', 'type');
        eventStore.createIndex('level', 'level');
        eventStore.createIndex('agentId', 'agentId');
      }

      // Sensor history
      if (!db.objectStoreNames.contains(STORES.SENSOR_HISTORY)) {
        const sensorStore = db.createObjectStore(STORES.SENSOR_HISTORY, { keyPath: 'id', autoIncrement: true });
        sensorStore.createIndex('timestamp', 'timestamp');
        sensorStore.createIndex('tripId', 'tripId');
      }

      // Hazards
      if (!db.objectStoreNames.contains(STORES.HAZARDS)) {
        const hazardStore = db.createObjectStore(STORES.HAZARDS, { keyPath: 'id', autoIncrement: true });
        hazardStore.createIndex('timestamp', 'timestamp');
        hazardStore.createIndex('type', 'type');
        hazardStore.createIndex('location', 'location');
      }

      // Maintenance
      if (!db.objectStoreNames.contains(STORES.MAINTENANCE)) {
        const maintStore = db.createObjectStore(STORES.MAINTENANCE, { keyPath: 'id', autoIncrement: true });
        maintStore.createIndex('timestamp', 'timestamp');
        maintStore.createIndex('component', 'component');
        maintStore.createIndex('status', 'status');
      }

      // Alerts
      if (!db.objectStoreNames.contains(STORES.ALERTS)) {
        const alertStore = db.createObjectStore(STORES.ALERTS, { keyPath: 'id', autoIncrement: true });
        alertStore.createIndex('timestamp', 'timestamp');
        alertStore.createIndex('level', 'level');
      }
    };

    request.onsuccess = (e) => {
      dbInstance = e.target.result;
      resolve(dbInstance);
    };

    request.onerror = (e) => {
      console.error('[DB] Failed to open:', e.target.error);
      reject(e.target.error);
    };
  });
}

async function getStore(storeName, mode = 'readonly') {
  const db = await openDB();
  const tx = db.transaction(storeName, mode);
  return tx.objectStore(storeName);
}

// Generic CRUD operations
export const db = {
  async add(storeName, data) {
    const store = await getStore(storeName, 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.add({ ...data, timestamp: data.timestamp || Date.now() });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async get(storeName, id) {
    const store = await getStore(storeName);
    return new Promise((resolve, reject) => {
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async getAll(storeName, limit = 100) {
    const store = await getStore(storeName);
    return new Promise((resolve, reject) => {
      const results = [];
      const request = store.openCursor(null, 'prev'); // newest first
      request.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor && results.length < limit) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      request.onerror = () => reject(request.error);
    });
  },

  async getByIndex(storeName, indexName, value, limit = 50) {
    const store = await getStore(storeName);
    const index = store.index(indexName);
    return new Promise((resolve, reject) => {
      const results = [];
      const request = index.openCursor(IDBKeyRange.only(value), 'prev');
      request.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor && results.length < limit) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      request.onerror = () => reject(request.error);
    });
  },

  async getByTimeRange(storeName, startTime, endTime, limit = 200) {
    const store = await getStore(storeName);
    const index = store.index('timestamp');
    const range = IDBKeyRange.bound(startTime, endTime);
    return new Promise((resolve, reject) => {
      const results = [];
      const request = index.openCursor(range, 'prev');
      request.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor && results.length < limit) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      request.onerror = () => reject(request.error);
    });
  },

  async update(storeName, data) {
    const store = await getStore(storeName, 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.put(data);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async delete(storeName, id) {
    const store = await getStore(storeName, 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  async count(storeName) {
    const store = await getStore(storeName);
    return new Promise((resolve, reject) => {
      const request = store.count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async clear(storeName) {
    const store = await getStore(storeName, 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  async clearAll() {
    for (const name of Object.values(STORES)) {
      await this.clear(name);
    }
  },

  STORES
};

export default db;
