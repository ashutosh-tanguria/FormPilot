let dbPromise;
function openDB() {
  return (dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("formpilot", 2);
    req.onupgradeneeded = () => {
      for (const n of ["profiles", "history", "checkpoints", "secrets"])
        if (!req.result.objectStoreNames.contains(n))
          req.result.createObjectStore(n, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
async function op(store, mode, fn) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(store, mode);
    const r = fn(tx.objectStore(store));
    tx.oncomplete = () => res(r.result);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
}
export const all = (s) => op(s, "readonly", (o) => o.getAll());
export const get = (s, k) => op(s, "readonly", (o) => o.get(k));
export const put = (s, v) => op(s, "readwrite", (o) => o.put(v));
export const remove = (s, k) => op(s, "readwrite", (o) => o.delete(k));
export const clear = (s) => op(s, "readwrite", (o) => o.clear());

// All profile rows and inactive provider presets commit or roll back together.
export async function restoreBackup(payload, mode, mergeProfile, draft) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["profiles", "secrets"], "readwrite");
    tx.oncomplete = resolve;
    tx.onerror = tx.onabort = () =>
      reject(tx.error || Error("Restore interrupted"));
    const rows = tx.objectStore("profiles"),
      secrets = tx.objectStore("secrets");
    if (mode === "Replace") rows.clear();
    else if (draft) rows.put(draft);
    for (const p of payload.profiles) {
      const read = rows.get(p.id);
      read.onsuccess = () => {
        try {
          if (mode === "Settings only") {
            if (read.result || p.id === "v1-active")
              rows.put({
                ...read.result,
                id: p.id,
                facts: read.result?.facts || {},
                prefs: p.prefs || {},
                style: p.style || "",
              });
          } else rows.put(mode === "Merge" ? mergeProfile(read.result, p) : p);
        } catch {
          tx.abort();
        }
      };
    }
    for (const id of ["active", "fallback"]) {
      const config = payload.providers.find((c) => c.id === id);
      if (mode === "Replace") {
        secrets.delete("preset-" + id);
        if (!config) secrets.delete(id);
      }
      if (config) {
        secrets.put({ ...config, id: "preset-" + id });
        const req = secrets.get(id);
        req.onsuccess = () => {
          const existing = req.result;
          if (
            mode === "Replace" &&
            existing &&
            ["provider", "base", "model", "paid", "fallback"].some(
              (k) => (existing[k] || false) !== (config[k] || false),
            )
          )
            secrets.delete(id);
        };
      }
    }
  });
}
