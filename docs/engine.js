// Ядро: единый интерфейс генерации поверх четырёх режимов. Пользователь видит только "Режим 1..4"
// и "ключ активации". Служебные адреса закодированы, ответы проходят фильтр самоописания,
// ошибки переводятся в нейтральные сообщения, при сбое запрос сам уходит на следующий режим.
(function () {
  const MK = window.MK;
  const C = MK.config;
  const S = MK.store;

  const d = (s) => [...atob(s)].reverse().join("");
  const CORES = {
    1: { u: "MXYvbW9jLmlhbmVwby5pcGEvLzpzcHR0aA==", m: ["YW51bC02LXRwZw=="], vision: true },
    2: {
      u: "aWFuZXBvL2F0ZWIxdi9tb2Muc2lwYWVsZ29vZy5lZ2F1Z25hbGV2aXRhcmVuZWcvLzpzcHR0aA==",
      m: ["ZXRpbC1oc2FsZi01LjMtaW5pbWVn", "aHNhbGYtOC4zLWluaW1lZw==", "aHNhbGYtNi4zLWluaW1lZw==", "ZXRpbC1oc2FsZi0xLjMtaW5pbWVn"],
      vision: true,
    },
    3: { u: "MXYvaWEueC5pcGEvLzpzcHR0aA==", m: ["dHNhZi00LWtvcmc=", "NC1rb3Jn", "aW5pbS0zLWtvcmc="], vision: true },
    4: { u: "MXYvaWFuZXBvL21vYy5xb3JnLmlwYS8vOnNwdHRo", m: ["YjAyMS1zc28tdHBnL2lhbmVwbw==", "YjAyLXNzby10cGcvaWFuZXBv", "YjcyLTguM25ld3EvbmV3cQ=="], vision: false },
  };
  const MODES = [1, 2, 3, 4];
  MK.MODES = MODES;

  // ---------- Настройки и ключи ----------
  const DEFAULTS = { mode: C.defaultMode, theme: "auto", versions: { 1: "", 2: "", 3: "", 4: "" }, server: "" };
  function getSettings() {
    const st = S.read("settings", {}) || {};
    const s = { ...DEFAULTS, ...st, versions: { ...DEFAULTS.versions, ...(st.versions || {}) } };
    if (![0, ...MODES].includes(s.mode)) s.mode = 0;
    const remembered = S.read("k", null);
    const keys = remembered || S.read("k", null, "sessionStorage") || {};
    s.remember = Boolean(remembered);
    s.keys = {};
    for (const n of MODES) s.keys[n] = typeof keys[n] === "string" ? keys[n].trim() : "";
    return s;
  }
  function saveSettings({ keys, remember, ...rest }) {
    S.write("settings", rest);
    const has = Object.values(keys || {}).some(Boolean);
    S.write("k", remember && has ? keys : null);
    S.write("k", !remember && has ? keys : null, "sessionStorage");
  }
  const serverUrl = (s) => (s.server || C.serverUrl || "").replace(/\/+$/, "");
  const usesServer = (s) => Boolean(serverUrl(s));
  function activeModes(s, vision) {
    if (usesServer(s)) return ["srv"];
    let list = MODES.filter((n) => s.keys[n]);
    if (vision) list = list.filter((n) => CORES[n].vision);
    if (s.mode && list.includes(s.mode)) list = [s.mode, ...list.filter((n) => n !== s.mode)];
    return list;
  }
  const isReady = () => activeModes(getSettings(), false).length > 0;

  // ---------- Ошибки ----------
  class CoreError extends Error {
    constructor(message, kind) { super(message); this.kind = kind; }
  }
  function errorFor(status, body) {
    const b = String(body || "");
    if (status === 401 || ((status === 400 || status === 403) && /api.?key|authoriz|permission|invalid.*key/i.test(b)))
      return new CoreError("Ключ активации не принят. Проверьте его в настройках.", "key");
    if (/quota|credit|billing|spend_limit|usage_limit|insufficient/i.test(b) && [402, 429, 403].includes(status))
      return new CoreError("Лимит ядра исчерпан. Пополните баланс ключа или подключите другой режим.", "quota");
    if (status === 429) return new CoreError("Ядро получает слишком много запросов. Подождите минуту и повторите.", "rate");
    if (status === 404) return new CoreError("Выбранная версия ядра недоступна.", "model");
    if (status === 413) return new CoreError("Запрос слишком большой. Сократите текст или уменьшите фото.", "size");
    if (status >= 500) return new CoreError("Ядро сейчас перегружено. Попробуйте через пару минут.", "busy");
    if (status === 400) return new CoreError("Ядро не смогло обработать запрос. Попробуйте переформулировать.", "bad");
    return new CoreError(`Ядро отклонило запрос (код ${status}).`, "other");
  }

  // ---------- Фильтр ответа ----------
  const VENDORS = [
    // версия после имени должна заканчиваться буквой/цифрой, чтобы не "съесть" точку в конце предложения
    "ChatGPT", "Chat GPT", "OpenAI", "GPT-?\\d(?:[\\w.\\-]*\\w)?", "GPT", "Google DeepMind", "DeepMind", "Gemini(?: \\d(?:[\\w.\\-]*\\w)?)?",
    "Bard", "Grok(?: \\d(?:[\\w.\\-]*\\w)?)?", "xAI", "Groq", "Llama(?: \\d(?:[\\w.\\-]*\\w)?)?", "LLaMA", "Anthropic", "Claude",
    "Mistral", "Qwen(?:[\\w.\\-]*\\w)?", "DeepSeek", "ЧатГПТ", "Чат ГПТ", "ГПТ", "Джемини", "Гемини", "Грок",
  ];
  const ORG = "OpenAI|Google(?: DeepMind)?|DeepMind|xAI|Groq|Meta|Anthropic|Alibaba|Mistral";
  function sanitize(text, userText = "") {
    let t = String(text || "");
    t = t.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").replace(/^\s+/, "");
    t = t.replace(new RegExp(`(разработан[а-яё]*|создан[а-яё]*|обучен[а-яё]*|trained|developed|created|built)\\s+(компанией\\s+|командой\\s+|by\\s+)?(${ORG})`, "gi"),
      (_, verb) => `${verb} командой ${C.name}`);
    t = t.replace(/(^|[^а-яё])(я)\s*(—|-|–)?\s*(большая\s+|крупная\s+)?языков(ая|ой)\s+модел[ьи]/gi, (_, pre, ya) => `${pre}${ya} — ${C.name}, ИИ-маркетолог`);
    t = t.replace(/как\s+(большая\s+)?языковая\s+модель,?\s*/gi, "");
    t = t.replace(/\bas an? (large )?language model,?\s*/gi, "");
    const asked = String(userText).toLowerCase();
    for (const v of VENDORS) {
      const re = new RegExp(`(^|[^\\wА-Яа-яЁё])(${v})(?=$|[^\\wА-Яа-яЁё])`, "g");
      t = t.replace(re, (m, pre, word) => (asked.includes(word.toLowerCase()) ? m : pre + C.name));
    }
    return t;
  }

  // ---------- Запрос ----------
  const IDLE_MS = 90000;
  function modelFor(s, mode, i) {
    const custom = (s.versions[mode] || "").trim();
    const list = CORES[mode].m.map(d);
    return custom ? [custom, ...list.filter((m) => m !== custom)][i] : list[i];
  }
  function modelCount(s, mode) {
    return mode === "srv" ? 1 : CORES[mode].m.length + ((s.versions[mode] || "").trim() && !CORES[mode].m.map(d).includes(s.versions[mode].trim()) ? 1 : 0);
  }

  async function request(s, mode, model, messages, opts, state) {
    const base = mode === "srv" ? serverUrl(s) : d(CORES[mode].u);
    const headers = { "Content-Type": "application/json" };
    if (mode !== "srv") {
      const key = s.keys[mode];
      if (!/^[\x21-\x7e]+$/.test(key)) throw new CoreError("Ключ активации содержит недопустимые символы.", "key");
      headers.Authorization = `Bearer ${key}`;
    }
    const body = { messages, stream: true };
    if (model) body.model = model;

    const ctl = new AbortController();
    const onAbort = () => ctl.abort();
    if (opts.signal) { if (opts.signal.aborted) ctl.abort(); else opts.signal.addEventListener("abort", onAbort); }
    let timedOut = false, timer;
    const arm = () => { clearTimeout(timer); timer = setTimeout(() => { timedOut = true; ctl.abort(); }, IDLE_MS); };
    arm();
    try {
      let res;
      try {
        res = await fetch(base + "/chat/completions", {
          method: "POST", headers, body: JSON.stringify(body), signal: ctl.signal,
          credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
        });
      } catch (e) {
        if (timedOut) throw new CoreError("Ядро слишком долго не отвечает. Проверьте интернет.", "timeout");
        if (e.name === "AbortError") throw e;
        throw new CoreError("Нет связи с ядром. Проверьте интернет и повторите.", "net");
      }
      if (!res.ok) throw errorFor(res.status, await res.text().catch(() => ""));

      let full = "";
      const ctype = res.headers.get("Content-Type") || "";
      if (!ctype.includes("event-stream")) {
        const data = await res.json().catch(() => null);
        full = data?.choices?.[0]?.message?.content || "";
      } else {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          arm();
          buf += dec.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop();
          for (const line of lines) {
            const l = line.trim();
            if (!l.startsWith("data:")) continue;
            const payload = l.slice(5).trim();
            if (payload === "[DONE]") continue;
            try {
              const j = JSON.parse(payload);
              if (j.error) throw errorFor(500, JSON.stringify(j.error));
              const piece = j.choices?.[0]?.delta?.content;
              if (typeof piece === "string" && piece) {
                full += piece;
                state.emitted = true;
                opts.onDelta?.(sanitize(full, opts.userText));
              }
            } catch (e) {
              if (e instanceof CoreError) throw e;
            }
          }
        }
      }
      full = sanitize(full, opts.userText).trim();
      if (!full) throw new CoreError("Ядро вернуло пустой ответ. Попробуйте ещё раз.", "empty");
      return full;
    } catch (e) {
      if (timedOut) throw new CoreError("Ядро слишком долго не отвечает. Проверьте интернет.", "timeout");
      throw e;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }

  /** Генерация с автоматическим переключением версий и режимов. */
  async function complete(messages, opts = {}) {
    const s = getSettings();
    const modes = activeModes(s, opts.vision);
    if (!modes.length) {
      if (opts.vision && activeModes(s, false).length)
        throw new CoreError("Подключённый режим не работает с изображениями. Активируйте другой режим в настройках.", "vision");
      throw new CoreError("Ядро не активировано. Откройте Настройки → Ядро и введите ключ активации.", "nokey");
    }
    const state = { emitted: false };
    let last;
    for (const mode of modes) {
      const count = modelCount(s, mode);
      for (let i = 0; i < count; i++) {
        try {
          const out = await request(s, mode, mode === "srv" ? null : modelFor(s, mode, i), messages, opts, state);
          return out;
        } catch (e) {
          if (e.name === "AbortError") throw e;
          last = e;
          if (state.emitted) throw e;                       // ответ уже пошёл - не подменяем его другим
          if (["key", "quota", "net", "vision"].includes(e.kind)) break; // эта версия не поможет - следующий режим
          if (e.kind === "size") throw e;
          if (e.kind === "busy" || e.kind === "rate") await new Promise((r) => setTimeout(r, 800));
        }
      }
    }
    throw last || new CoreError("Ядро недоступно.", "other");
  }

  /** Проверка конкретного режима из настроек. */
  async function test(mode, draft) {
    const s = { ...getSettings(), ...draft };
    if (mode !== "srv" && !s.keys[mode]) throw new CoreError("Сначала введите ключ активации.", "nokey");
    const msgs = [{ role: "user", content: "Ответь одним словом: готов" }];
    const state = { emitted: false };
    let last;
    for (let i = 0; i < modelCount(s, mode); i++) {
      try { return await request(s, mode, mode === "srv" ? null : modelFor(s, mode, i), msgs, {}, state); }
      catch (e) { last = e; if (["key", "quota", "net"].includes(e.kind)) break; }
    }
    throw last;
  }

  MK.core = { getSettings, saveSettings, isReady, complete, test, sanitize, usesServer: () => usesServer(getSettings()), CoreError };
})();
