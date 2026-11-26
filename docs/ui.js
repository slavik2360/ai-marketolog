// Общие компоненты интерфейса: построитель DOM, иконки, Markdown, уведомления, голосовой ввод,
// карточка результата с версиями, правками, превью "как в соцсети" и оценкой текста.
(function () {
  const MK = window.MK;
  const S = MK.store;

  // ---------- DOM ----------
  // append/replaceChildren пропускают null/false: так удобно писать условные элементы "cond ? el : null".
  for (const m of ["append", "replaceChildren", "prepend"]) {
    const orig = Element.prototype[m];
    Element.prototype[m] = function (...kids) { return orig.apply(this, kids.filter((k) => k != null && k !== false)); };
  }
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "html") el.innerHTML = v;
        else if (k === "value") el.value = v;
        else if (k === "checked" || k === "disabled" || k === "selected") el[k] = Boolean(v);
        else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
        else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
        else el.setAttribute(k, v === true ? "" : v);
      }
    }
    for (const c of kids.flat(Infinity)) if (c != null && c !== false && c !== "") el.append(c.nodeType ? c : String(c));
    return el;
  }
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- Иконки ----------
  const P = {
    home: '<path d="m3 9.5 9-7 9 7V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22v-9h6v9"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    brief: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    up: '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
    down: '<path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/>',
    star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
    share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4M12 2v13"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    spark: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/><path d="M19 3v4M17 5h4"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    bubble: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    gauge: '<path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  };
  function icon(name, size = 20, cls = "") {
    const s = h("span", { class: "ic " + cls, "aria-hidden": "true" });
    s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${P[name] || ""}</svg>`;
    return s;
  }
  function logo(size = 32) {
    const s = h("span", { class: "logo-mark", style: { width: size + "px", height: size + "px" } });
    s.innerHTML = `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect width="32" height="32" rx="9" fill="var(--accent)"/><path d="M16 6.5l2.3 6.9 6.9 2.6-6.9 2.6L16 25.5l-2.3-6.9-6.9-2.6 6.9-2.6z" fill="#fff"/></svg>`;
    return s;
  }

  // ---------- Markdown ----------
  function inline(s) {
    return s
      .replace(/`([^`\n]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
      .replace(/__([^_\n]+)__/g, "<strong>$1</strong>")
      .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>")
      .replace(/(^|[\s(«])_([^_\n]+)_(?=[\s).,!?:;»]|$)/g, "$1<em>$2</em>")
      .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
  }
  function md(src) {
    const lines = esc(src).split("\n");
    let html = "", list = null, para = [];
    const flushP = () => { if (para.length) { html += `<p>${para.map(inline).join("<br>")}</p>`; para = []; } };
    const flushL = () => { if (list) { html += `</${list}>`; list = null; } };
    const cells = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].trim();
      let m;
      if (!l) { flushP(); flushL(); continue; }
      if ((m = l.match(/^(#{1,4})\s+(.*)$/))) { flushP(); flushL(); const n = Math.min(4, m[1].length + 1); html += `<h${n}>${inline(m[2])}</h${n}>`; continue; }
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(l)) { flushP(); flushL(); html += "<hr>"; continue; }
      if (l.startsWith("|") && lines[i + 1] && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
        flushP(); flushL();
        const head = cells(l);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(cells(lines[i++]));
        i--;
        html += `<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
        continue;
      }
      if ((m = l.match(/^[-*•]\s+(.*)$/))) { flushP(); if (list !== "ul") { flushL(); html += "<ul>"; list = "ul"; } html += `<li>${inline(m[1])}</li>`; continue; }
      if ((m = l.match(/^(\d+)[.)]\s+(.*)$/))) { flushP(); if (list !== "ol") { flushL(); html += `<ol start="${m[1]}">`; list = "ol"; } html += `<li>${inline(m[2])}</li>`; continue; }
      if ((m = l.match(/^&gt;\s?(.*)$/))) { flushP(); flushL(); html += `<blockquote>${inline(m[1])}</blockquote>`; continue; }
      flushL();
      para.push(l);
    }
    flushP(); flushL();
    return html;
  }
  /** Текст без разметки - для вставки в соцсети. */
  function plain(src) {
    return String(src || "")
      .replace(/^\s*\|?[\s:|-]*-{2,}[\s:|-]*$/gm, "").replace(/^\s*-{3,}\s*$/gm, "")
      .replace(/^\s*\|(.*)\|\s*$/gm, (_, row) => row.split("|").map((c) => c.trim()).join(" — "))
      .replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/__([^_\n]+)__/g, "$1")
      .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, "$1$2")
      .replace(/^#{1,4}\s+/gm, "").replace(/`([^`]+)`/g, "$1")
      .replace(/^\s*[-*]\s+/gm, "• ").replace(/^>\s?/gm, "")
      .replace(/\n{3,}/g, "\n\n").trim();
  }
  const VARIANT_SPLIT = /^\s*-{3,}\s*$/m;

  // ---------- Мелочи ----------
  let toastTimer;
  function toast(msg, kind = "") {
    let t = document.getElementById("toast");
    if (!t) { t = h("div", { id: "toast", role: "status" }); document.body.append(t); }
    t.className = "toast show " + kind;
    t.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = h("textarea", { value: text, style: { position: "fixed", opacity: "0" } });
      document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    toast("Скопировано");
  }
  function download(name, text) {
    const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function share(text, title) {
    if (navigator.share) {
      try { await navigator.share({ title, text }); } catch { /* отмена */ }
    } else copy(text);
  }
  function timeAgo(ts) {
    const s = (Date.now() - ts) / 1000;
    if (s < 60) return "только что";
    if (s < 3600) return `${Math.floor(s / 60)} мин назад`;
    if (s < 86400) return `${Math.floor(s / 3600)} ч назад`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)} дн назад`;
    return new Date(ts).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  }

  /** Сжатие фото перед отправкой: до 1280px по длинной стороне, JPEG. */
  function imageToDataUrl(file, max = 1280) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = h("canvas", { width: Math.round(img.width * k), height: Math.round(img.height * k) });
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Не удалось открыть изображение.")); };
      img.src = url;
    });
  }

  /** Кнопка голосового ввода в поле (если браузер умеет распознавать речь). */
  function micButton(field) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    let rec = null;
    const btn = h("button", { type: "button", class: "mic", title: "Надиктовать" }, icon("mic", 18));
    btn.onclick = () => {
      if (rec) { rec.stop(); return; }
      rec = new SR();
      const lang = MK.brand.active()?.lang === "Қазақша" ? "kk-KZ" : "ru-RU";
      rec.lang = lang; rec.interimResults = true; rec.continuous = true;
      const base = field.value ? field.value.replace(/\s*$/, " ") : "";
      rec.onresult = (e) => {
        let txt = "";
        for (const r of e.results) txt += r[0].transcript;
        field.value = base + txt;
        field.dispatchEvent(new Event("input"));
      };
      rec.onend = () => { rec = null; btn.classList.remove("on"); };
      rec.onerror = () => toast("Микрофон недоступен");
      btn.classList.add("on");
      rec.start();
    };
    return btn;
  }

  /** Человечное сообщение об ошибке ядра. */
  function errorBox(e, retry) {
    const box = h("div", { class: "err" }, h("div", { class: "err-t" }, "⚠️ " + (e.message || "Что-то пошло не так.")));
    if (e.kind === "nokey" || e.kind === "key" || e.kind === "vision") box.append(h("a", { href: "#settings", class: "btn sm" }, icon("key", 16), "Открыть настройки ядра"));
    else if (retry) box.append(h("button", { class: "btn sm", onclick: retry }, icon("refresh", 16), "Повторить"));
    return box;
  }

  // ---------- Превью "как в соцсети" ----------
  function avatar(brand, size = 36) {
    const name = brand?.name || MK.config.name;
    return h("span", { class: "ava", style: { width: size + "px", height: size + "px", fontSize: size * 0.42 + "px" } }, name.trim()[0]?.toUpperCase() || "J");
  }
  const handle = (b) => (b?.name || "your.brand").toLowerCase().replace(/[«»"']/g, "").replace(/[^a-zа-яё0-9әғқңөұүһі]+/gi, ".").replace(/^\.|\.$/g, "").slice(0, 24) || "brand";

  function igPreview(text) {
    const b = MK.brand.active();
    const t = plain(text);
    const short = [...t].length > 125;
    const cap = h("div", { class: "ig-cap" }, h("b", null, handle(b) + " "), short ? [...t].slice(0, 125).join("") : t);
    if (short) {
      const more = h("button", { class: "ig-more" }, "... ещё");
      more.onclick = () => { cap.replaceChildren(h("b", null, handle(b) + " "), t); };
      cap.append(more);
    }
    return h("div", { class: "ig" },
      h("div", { class: "ig-head" }, avatar(b, 32), h("b", null, handle(b)), h("span", { class: "ig-dot" }, icon("more", 18))),
      h("div", { class: "ig-img" }, logo(54), h("span", null, "Ваше фото или видео")),
      h("div", { class: "ig-actions" }, icon("heart", 24), icon("bubble", 22), icon("send", 22), h("span", { class: "sp" }), icon("bookmark", 22)),
      h("div", { class: "ig-likes" }, "Нравится: 1 248"),
      cap);
  }
  function tgPreview(text) {
    const b = MK.brand.active();
    const now = new Date();
    return h("div", { class: "tg" },
      h("div", { class: "tg-head" }, avatar(b, 34), h("div", null, h("b", null, b?.name || "Ваш канал"), h("small", null, "12 480 подписчиков"))),
      h("div", { class: "tg-msg" }, h("div", { class: "tg-body", html: md(text) }),
        h("div", { class: "tg-meta" }, icon("eye", 13), " 3,2K · ", `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`)));
  }

  // ---------- Оценка текста ----------
  function scoreRing(score, size = 64) {
    const r = 26, c = 2 * Math.PI * r;
    const color = score >= 80 ? "var(--good)" : score >= 55 ? "var(--accent)" : "var(--bad)";
    const el = h("div", { class: "ring", style: { width: size + "px", height: size + "px" } });
    el.innerHTML = `<svg viewBox="0 0 60 60" width="${size}" height="${size}"><circle cx="30" cy="30" r="${r}" fill="none" stroke="var(--line)" stroke-width="6"/><circle cx="30" cy="30" r="${r}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - score / 100)}" transform="rotate(-90 30 30)"/></svg><b>${score}</b>`;
    return el;
  }
  function analysisBlock(text, platform) {
    const lim = MK.analyzer.LIMITS[platform] ? platform : "Instagram";
    const a = MK.analyzer.analyze(plain(text), lim);
    return h("div", { class: "analysis" },
      h("div", { class: "an-top" }, scoreRing(a.score),
        h("div", null, h("b", null, "Оценка текста"), h("small", null, `${a.m.chars} симв. · ${a.m.words} слов · ~${a.m.readMin} мин чтения · для ${lim}`))),
      h("ul", { class: "tips" }, a.tips.slice(0, 8).map((t) => h("li", { class: t.kind }, t.msg))));
  }

  // ---------- Карточка результата ----------
  const REFINES = [
    ["Ещё вариант", "Сделай совершенно другой вариант с другим подходом и другим хуком. Требования те же."],
    ["Короче", "Сократи примерно в 2 раза, сохранив главное."],
    ["Длиннее", "Сделай подробнее и глубже, добавь конкретики."],
    ["Живее", "Сделай живее и эмоциональнее, как пишет человек, а не компания."],
    ["Официальнее", "Сделай более деловым и сдержанным."],
    ["Смешнее", "Добавь уместного юмора."],
    ["+ эмодзи", "Добавь уместные эмодзи."],
    ["Без эмодзи", "Убери все эмодзи."],
    ["Қазақша", "Переведи результат на казахский язык (естественно, не дословно)."],
    ["Сильнее призыв", "Усиль призыв к действию и оффер."],
  ];

  /**
   * item: { toolId, title, task, values, outputs[], cur, rating, fav, brandId, id? }
   * Возвращает { el, run(messages, opts) }.
   */
  function resultCard(item, { onDelete } = {}) {
    const tool = MK.tools.byId(item.toolId);
    let mode = "text", busy = false, ctl = null, live = "";
    const platform = item.values?.platform;
    const el = h("article", { class: "card result" });
    const head = h("div", { class: "rc-head" });
    const body = h("div", { class: "rc-body" });
    const foot = h("div", { class: "rc-foot" });
    const extra = h("div", { class: "rc-extra" });
    el.append(head, body, extra, foot);

    const text = () => item.outputs?.[item.cur || 0] || "";
    const persist = (patch) => { Object.assign(item, patch); if (item.id) S.updateItem(item.id, patch); };

    function renderHead() {
      const n = item.outputs?.length || 0;
      head.replaceChildren(
        h("span", { class: "rc-ico" }, tool?.icon || "✨"),
        h("div", { class: "rc-title" }, h("b", null, item.title || tool?.title || "Результат"), h("small", null, item.ts ? timeAgo(item.ts) : MK.config.name)),
        n > 1 ? h("div", { class: "ver" },
          h("button", { class: "icon-btn", disabled: busy || item.cur === 0, onclick: () => { persist({ cur: item.cur - 1 }); renderAll(); } }, icon("back", 16)),
          h("span", null, `${item.cur + 1}/${n}`),
          h("button", { class: "icon-btn flip", disabled: busy || item.cur === n - 1, onclick: () => { persist({ cur: item.cur + 1 }); renderAll(); } }, icon("back", 16))) : null,
        h("div", { class: "seg mini" }, [["text", "Текст"], ["ig", "Insta"], ["tg", "TG"]].map(([k, l]) =>
          h("button", { class: mode === k ? "on" : "", disabled: busy, onclick: () => { mode = k; renderAll(); } }, l))));
    }
    function renderBody(streamText) {
      const t = streamText != null ? streamText : text();
      if (streamText != null) {
        body.className = "rc-body md streaming";
        body.innerHTML = t ? md(t) : '<div class="typing"><i></i><i></i><i></i></div>';
        return;
      }
      body.className = "rc-body md";
      body.replaceChildren();
      if (mode === "ig") return body.append(igPreview(t));
      if (mode === "tg") return body.append(tgPreview(t));
      const parts = tool?.variants ? t.split(VARIANT_SPLIT).map((p) => p.trim()).filter(Boolean) : [t];
      if (parts.length > 1) {
        parts.forEach((p) => body.append(h("div", { class: "variant" },
          h("div", { html: md(p) }),
          h("button", { class: "btn ghost sm", onclick: () => copy(plain(p)) }, icon("copy", 15), "Копировать"))));
      } else body.innerHTML = md(t);
    }
    function renderFoot() {
      if (busy) {
        foot.replaceChildren(h("button", { class: "btn ghost", onclick: () => ctl?.abort() }, icon("stop", 16), "Остановить"));
        return;
      }
      if (!text()) { foot.replaceChildren(); return; }
      const act = (ic, title, on, fn) => h("button", { class: "icon-btn" + (on ? " on" : ""), title, "aria-label": title, onclick: fn }, icon(ic, 19));
      const custom = h("input", { class: "inp", placeholder: "Своя правка: «добавь про доставку»…", onkeydown: (e) => { if (e.key === "Enter" && custom.value.trim()) refine(custom.value.trim()); } });
      foot.replaceChildren(
        h("div", { class: "rc-actions" },
          act("up", "Нравится", item.rating > 0, () => rate(1)),
          act("down", "Не нравится", item.rating < 0, () => rate(-1)),
          act("star", "В избранное", item.fav, () => { persist({ fav: !item.fav }); toast(item.fav ? "Добавлено в избранное" : "Убрано из избранного"); renderFoot(); }),
          h("span", { class: "sp" }),
          act("gauge", "Оценить текст", false, () => { extra.firstChild ? extra.replaceChildren() : extra.replaceChildren(analysisBlock(text(), platform)); }),
          act("share", "Поделиться", false, () => share(plain(text()), item.title)),
          act("download", "Скачать .txt", false, () => download(`${(item.title || "text").slice(0, 40)}.txt`, plain(text()))),
          onDelete ? act("trash", "Удалить", false, () => { if (confirm("Удалить этот результат?")) onDelete(); }) : null,
          h("button", { class: "btn sm", onclick: () => copy(plain(text())) }, icon("copy", 16), "Копировать")),
        item.task ? h("div", { class: "chips refine" }, REFINES.map(([l, instr]) => h("button", { class: "chip", onclick: () => refine(instr, l === "Ещё вариант") }, l))) : null,
        item.task ? h("div", { class: "custom-refine" }, custom, h("button", { class: "icon-btn", title: "Применить", onclick: () => custom.value.trim() && refine(custom.value.trim()) }, icon("send", 18))) : null);
    }
    function renderAll() { renderHead(); renderBody(); renderFoot(); }
    function rate(v) {
      persist({ rating: item.rating === v ? 0 : v });
      toast(item.rating > 0 ? `👍 ${MK.config.name} запомнит этот стиль` : item.rating < 0 ? "👎 Учтём — следующие будут лучше" : "Оценка снята");
      renderFoot();
    }

    async function run(messages, opts = {}) {
      busy = true; ctl = new AbortController(); live = "";
      extra.replaceChildren();
      mode = "text";
      renderHead(); renderBody(""); renderFoot();
      try {
        const out = await MK.core.complete(messages, { ...opts, signal: ctl.signal, onDelta: (t) => { live = t; renderBody(t); } });
        const outputs = [...(item.outputs || []), out];
        if (!item.id) {
          const saved = S.addItem({ ...item, outputs, cur: outputs.length - 1, brandId: MK.brand.active()?.id || null });
          Object.assign(item, saved);
        } else persist({ outputs, cur: outputs.length - 1 });
        item.outputs = outputs; item.cur = outputs.length - 1;
      } catch (e) {
        if (e.name === "AbortError") {
          if (live) { // сохраняем то, что успело прийти
            const outputs = [...(item.outputs || []), live];
            if (!item.id) Object.assign(item, S.addItem({ ...item, outputs, cur: outputs.length - 1, brandId: MK.brand.active()?.id || null }));
            else persist({ outputs, cur: outputs.length - 1 });
          }
        } else {
          busy = false;
          renderHead();
          if (text()) { renderBody(); renderFoot(); extra.replaceChildren(errorBox(e)); }
          else { body.replaceChildren(errorBox(e, () => run(messages, opts))); foot.replaceChildren(); }
          return;
        }
      }
      busy = false;
      renderAll();
      el.dispatchEvent(new CustomEvent("done"));
    }

    function refine(instr) {
      const msgs = [
        { role: "system", content: MK.brand.systemPrompt() },
        { role: "user", content: item.task },
        { role: "assistant", content: text() },
        { role: "user", content: instr + " Выдай только обновлённый результат целиком." },
      ];
      run(msgs, { userText: item.task + " " + instr });
    }

    if (text()) renderAll();
    return { el, run, item };
  }

  /** Короткая карточка в ленте (главная, библиотека). */
  function feedCard(item) {
    const tool = MK.tools.byId(item.toolId);
    const b = MK.brand.list().find((x) => x.id === item.brandId);
    const t = plain(item.outputs?.[item.cur || 0] || "");
    return h("a", { class: "card feed", href: `#item/${item.id}` },
      h("div", { class: "feed-head" }, avatar(b), h("div", null, h("b", null, b?.name || MK.config.name), h("small", null, `${tool?.icon || "✨"} ${item.title || tool?.title || ""} · ${timeAgo(item.ts)}`)),
        h("span", { class: "sp" }), item.fav ? icon("star", 16, "fav") : null, item.rating > 0 ? icon("up", 16, "liked") : null),
      h("p", { class: "feed-text" }, t.length > 260 ? t.slice(0, 260) + "…" : t));
  }

  MK.ui = { h, esc, icon, logo, md, plain, toast, copy, download, share, timeAgo, imageToDataUrl, micButton, errorBox, avatar, resultCard, feedCard, scoreRing, analysisBlock, igPreview, tgPreview };
})();
