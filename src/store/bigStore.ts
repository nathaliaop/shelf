/** The browser's database (IndexedDB), used as a plain cupboard: a name and a text. It holds far more than localStorage. */
const NAME = "shelf";
const TABLE = "kept";
/** Some private windows never answer. */
const PATIENCE = 4000;

let opened: Promise<IDBDatabase> | null = null;

const answer = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB failed"));
  });

function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const late = setTimeout(() => reject(new Error("IndexedDB did not answer")), PATIENCE);
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => void request.result.createObjectStore(TABLE);
    answer(request)
      .then((db) => {
        db.onclose = () => (opened = null);
        resolve(db);
      }, reject)
      .finally(() => clearTimeout(late));
  }).catch((error: unknown) => {
    opened = null;
    throw error;
  });
  return opened;
}

/** A phone can drop the connection while the page is in the background, so a failure gets one fresh try. */
async function twice<T>(work: (db: IDBDatabase) => Promise<T>): Promise<T> {
  try {
    return await work(await open());
  } catch {
    opened = null;
    return work(await open());
  }
}

export const readBig = (key: string): Promise<string | null> =>
  twice(async (db) => {
    const found: unknown = await answer(db.transaction(TABLE).objectStore(TABLE).get(key));
    return typeof found === "string" ? found : null;
  });

/** Settles once it is really on disk. */
export const writeBig = (key: string, value: string): Promise<void> =>
  twice(
    (db) =>
      new Promise((resolve, reject) => {
        const change = db.transaction(TABLE, "readwrite");
        change.oncomplete = () => resolve();
        change.onerror = change.onabort = () => reject(change.error ?? new Error("IndexedDB failed"));
        change.objectStore(TABLE).put(value, key);
      }),
  );
