const DB_NAME = 'RecipeDB';
const STORE_NAME = 'favorites';
const DB_VERSION = 2;

const toKey = recipeId => String(recipeId);

const openDB = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = event => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            return;
        }

        // Version 1 saved some ids as numbers and some as text.
        const store = event.target.transaction.objectStore(STORE_NAME);
        store.openCursor().onsuccess = cursorEvent => {
            const cursor = cursorEvent.target.result;
            if (!cursor) {
                return;
            }
            if (typeof cursor.value.id !== 'string') {
                store.put({ ...cursor.value, id: toKey(cursor.value.id) });
                cursor.delete();
            }
            cursor.continue();
        };
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});

export const addFavorite = async recipeId => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.put({ id: toKey(recipeId), timestamp: Date.now() });

        request.onsuccess = () => resolve(true);
        request.onerror = () => reject(request.error);
    });
};

export const removeFavorite = async recipeId => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.delete(toKey(recipeId));

        request.onsuccess = () => resolve(true);
        request.onerror = () => reject(request.error);
    });
};

export const getFavoriteById = async recipeId => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.get(toKey(recipeId));

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

export const getAllFavorites = async () => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => resolve(request.result.map(item => item.id));
        request.onerror = () => reject(request.error);
    });
};

export const clearAllFavorites = async () => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.clear();

        request.onsuccess = () => resolve(true);
        request.onerror = () => reject(request.error);
    });
};
