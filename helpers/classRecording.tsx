export type ClassConsent = { confirmed: true; confirmedAt: number };
export type ClassRecording = {
  id?: number;
  userId: number;
  consent: ClassConsent;
  savedAt: number;
  clip: Blob;
};

function withRecordings<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("fight-forge-class-recordings", 1);
    open.onerror = () => reject(open.error);
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore("recordings", { keyPath: "id", autoIncrement: true });
      store.createIndex("userId", "userId");
    };
    open.onsuccess = () => {
      const db = open.result;
      try {
        const transaction = db.transaction("recordings", mode);
        transaction.onabort = () => {
          db.close();
          reject(transaction.error);
        };
        const request = operation(transaction.objectStore("recordings"));
        transaction.oncomplete = () => {
          db.close();
          resolve(request.result);
        };
      } catch (error) {
        db.close();
        reject(error);
      }
    };
  });
}

function insertRecording(recording: ClassRecording) {
  return withRecordings("readwrite", (store) => store.add(recording));
}

export async function saveClassRecording(
  userId: number,
  clip: Blob,
  consent: ClassConsent | null,
  insert = insertRecording,
) {
  const savedAt = Date.now();
  if (consent?.confirmed !== true || !Number.isFinite(consent.confirmedAt) ||
      consent.confirmedAt <= 0 || consent.confirmedAt > savedAt) {
    throw new Error("Recording consent is required.");
  }
  if (!clip.size || !clip.type.startsWith("video/")) throw new Error("No class video to save.");

  const recording = { userId, clip, consent, savedAt };
  return { ...recording, id: Number(await insert(recording)) };
}

export async function listClassRecordings(userId: number): Promise<ClassRecording[]> {
  const records = await withRecordings<ClassRecording[]>(
    "readonly", (store) => store.index("userId").getAll(userId),
  );
  return records.reverse();
}
