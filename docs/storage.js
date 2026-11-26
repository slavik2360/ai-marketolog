// Локальное хранилище: всё живёт только на этом устройстве. Любая ошибка доступа - тихий откат в память.
(function () {
  const MK = window.MK;
  const P = "mk_";
  const memory = {};

  // memory - запасная копия на случай, если хранилище браузера недоступно (приватный режим и т.п.)
  function read(key, fallback, area = "localStorage") {
    const mk = area + ":" + key;
    try {
      const raw = window[area].getItem(P + key);
      if (raw == null) return memory[mk] != null ? memory[mk] : fallback;
      return JSON.parse(raw);
    } catch {
      return memory[mk] != null ? memory[mk] : fallback;
    }
  }
  function write(key, value, area = "localStorage") {
    memory[area + ":" + key] = value;
    try {
      if (value == null) window[area].removeItem(P + key);
      else window[area].setItem(P + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- История результатов ----------
  const HISTORY_MAX = 400;
  function history() { const h = read("history", []); return Array.isArray(h) ? h : []; }
  function saveHistory(list) {
    // при переполнении хранилища выкидываем старые записи, но не избранные
    let l = list.slice(0, HISTORY_MAX);
    while (!write("history", l) && l.length > 20) {
      const idx = l.map((x, i) => [x, i]).reverse().find(([x]) => !x.fav);
      if (!idx) break;
      l.splice(idx[1], 1);
    }
  }
  function addItem(item) {
    const it = { fav: false, rating: 0, cur: 0, ...item, id: uid(), ts: Date.now() };
    saveHistory([it, ...history()]);
    return it;
  }
  function updateItem(id, patch) {
    const list = history();
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) return null;
    list[i] = { ...list[i], ...patch };
    saveHistory(list);
    return list[i];
  }
  function getItem(id) { return history().find((x) => x.id === id) || null; }
  function removeItem(id) { saveHistory(history().filter((x) => x.id !== id)); }

  // ---------- Контент-план ----------
  function plan() { const p = read("plan", []); return Array.isArray(p) ? p : []; }
  function savePlan(list) { write("plan", list); }

  // ---------- Резервная копия ----------
  const BACKUP_KEYS = ["brands", "activeBrand", "history", "plan", "chat", "settings", "idea"];
  function exportAll() {
    const data = {};
    for (const k of BACKUP_KEYS) data[k] = read(k, null);
    return { app: "mk", v: 1, at: new Date().toISOString(), data };
  }
  function importAll(obj) {
    if (!obj || obj.app !== "mk" || !obj.data) throw new Error("Это не файл резервной копии приложения.");
    for (const k of BACKUP_KEYS) if (obj.data[k] != null) write(k, obj.data[k]);
  }
  function clearAll() {
    try {
      for (const area of ["localStorage", "sessionStorage"]) {
        Object.keys(window[area]).filter((k) => k.startsWith(P)).forEach((k) => window[area].removeItem(k));
      }
    } catch { /* недоступно */ }
    for (const k of Object.keys(memory)) delete memory[k];
  }

  MK.store = { read, write, uid, history, addItem, updateItem, getItem, removeItem, plan, savePlan, exportAll, importAll, clearAll };
})();
