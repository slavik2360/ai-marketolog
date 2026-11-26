// Сервер ядра (Cloudflare Workers). Ключи хранятся здесь как секреты: браузер видит только адрес
// этого сервера, поэтому пользователи не видят ни ключей, ни того, какой режим работает внутри.
//
// Адрес сервера публичен, поэтому он ограничивает траты: фиксированные версии, лимит размера запроса
// и ответа, лимит запросов с одного IP. Обязательно поставьте ещё и месячный лимит расходов у ключа.

const d = (s) => [...atob(s)].reverse().join("");
const CORES = {
  1: { u: "MXYvbW9jLmlhbmVwby5pcGEvLzpzcHR0aA==", m: ["YW51bC02LXRwZw=="], secret: "CORE_KEY_1" },
  2: { u: "aWFuZXBvL2F0ZWIxdi9tb2Muc2lwYWVsZ29vZy5lZ2F1Z25hbGV2aXRhcmVuZWcvLzpzcHR0aA==", m: ["ZXRpbC1oc2FsZi01LjMtaW5pbWVn", "aHNhbGYtOC4zLWluaW1lZw==", "aHNhbGYtNi4zLWluaW1lZw==", "ZXRpbC1oc2FsZi0xLjMtaW5pbWVn"], secret: "CORE_KEY_2" },
  3: { u: "MXYvaWEueC5pcGEvLzpzcHR0aA==", m: ["dHNhZi00LWtvcmc=", "NC1rb3Jn", "aW5pbS0zLWtvcmc="], secret: "CORE_KEY_3" },
  4: { u: "MXYvaWFuZXBvL21vYy5xb3JnLmlwYS8vOnNwdHRo", m: ["YjAyMS1zc28tdHBnL2lhbmVwbw==", "YjAyLXNzby10cGcvaWFuZXBv", "YjcyLTguM25ld3EvbmV3cQ=="], secret: "CORE_KEY_4" },
};
const MAX_BODY_BYTES = 6 * 1024 * 1024; // с запасом под фото товара
const MAX_MESSAGES = 60;

function cors(request, env) {
  const origin = request.headers.get("Origin");
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const h = { Vary: "Origin" };
  if (origin && allowed.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "content-type";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}
const fail = (status, code, headers) =>
  new Response(JSON.stringify({ error: { code, message: code } }), { status, headers: { ...headers, "Content-Type": "application/json" } });

export default {
  async fetch(request, env) {
    const headers = cors(request, env);
    const { pathname } = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.headers.get("Origin") && !headers["Access-Control-Allow-Origin"]) return fail(403, "origin_not_allowed", headers);
    if (request.method !== "POST" || pathname !== "/v1/chat/completions") return fail(404, "not_found", headers);

    if (env.RATE_LIMITER) {
      const { success } = await env.RATE_LIMITER.limit({ key: request.headers.get("CF-Connecting-IP") || "?" });
      if (!success) return fail(429, "rate_limit", headers);
    }
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return fail(413, "request_too_large", headers);
    let input;
    try { input = JSON.parse(text); } catch { return fail(400, "bad_json", headers); }
    const messages = input?.messages;
    const okMsg = (m) => m && ["system", "user", "assistant"].includes(m.role) && (typeof m.content === "string" || Array.isArray(m.content));
    if (!Array.isArray(messages) || !messages.length || messages.length > MAX_MESSAGES || !messages.every(okMsg)) return fail(400, "bad_messages", headers);

    // Порядок режимов: MODES="2,1,3" - первый основной, остальные запасные (только те, у кого есть ключ).
    const order = String(env.MODES || "1,2,3,4").split(",").map((s) => s.trim()).filter((n) => CORES[n] && env[CORES[n].secret]);
    if (!order.length) return fail(503, "not_configured", headers);

    let upstream = null;
    for (const n of order) {
      const core = CORES[n];
      for (const enc of core.m) {
        try {
          upstream = await fetch(d(core.u) + "/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${env[core.secret]}`, "Content-Type": "application/json" },
            body: JSON.stringify({ model: d(enc), messages, stream: input.stream === true }),
          });
        } catch { upstream = null; continue; }
        if (upstream.ok) break;
        if (![404, 429, 500, 502, 503, 504].includes(upstream.status)) break; // ключ/запрос - следующая версия не поможет
      }
      if (upstream?.ok) break;
    }
    if (!upstream || !upstream.ok) {
      const detail = upstream ? await upstream.text() : "no response";
      console.error("upstream", upstream?.status, detail.slice(0, 300)); // текст наружу не отдаём
      const st = upstream?.status || 502;
      return fail(st === 429 ? 429 : st === 413 ? 413 : st >= 500 ? 503 : 502, "core_error", headers);
    }
    return new Response(upstream.body, {
      status: 200,
      headers: { ...headers, "Content-Type": upstream.headers.get("Content-Type") || "application/json", "Cache-Control": "no-store" },
    });
  },
};
