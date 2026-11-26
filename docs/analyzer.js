// Собственный офлайн-анализатор: оценивает текст без интернета и без ИИ.
// Также здесь маркетинговые калькуляторы и календарь праздников Казахстана.
(function () {
  const MK = window.MK;

  const LIMITS = {
    "Instagram": { max: 2200, fold: 125, tags: 30 },
    "Telegram (с фото)": { max: 1024 },
    "Telegram (без фото)": { max: 4096 },
    "TikTok": { max: 2200, tags: 10 },
    "Threads": { max: 500 },
    "X (Twitter)": { max: 280 },
    "LinkedIn": { max: 3000, fold: 210 },
    "Facebook": { max: 63206, fold: 480 },
    "VK": { max: 16384 },
    "WhatsApp": { max: 1000 },
    "SMS": { max: 70 },
    "Google Ads заголовок": { max: 30 },
    "Google Ads описание": { max: 90 },
    "Яндекс Директ заголовок": { max: 56 },
    "Яндекс Директ текст": { max: 81 },
    "Meta Ads основной текст": { max: 125 },
  };

  const CTA = /(пиши|напиши|звони|позвони|жми|нажми|переход|перейди|закаж|заказ|оформи|запиш|купи|покупай|бронир|забронир|оставь|оставьте|подпиш|сохрани|получи|узна|успей|приход|ждём|ждем|ссылк|директ|whatsapp|ватсап|вотсап|каспи|kaspi|в профиле|в шапке|жазыңыз|қоңырау|тапсырыс|сілтеме|келіңіз)/i;
  const WATER = ["очень", "просто", "как бы", "в общем", "собственно", "конечно", "вообще", "буквально", "действительно", "фактически", "в принципе", "так сказать", "на самом деле", "абсолютно", "разнообразный", "уникальный", "качественный", "индивидуальный подход", "широкий ассортимент", "высокое качество", "лучший", "профессионалы своего дела", "команда профессионалов"];
  const BUREAU = ["осуществля", "является", "являются", "в рамках", "данный", "данная", "данного", "в целях", "производится", "производить", "в соответствии", "вышеуказ", "нижеследующ", "в связи с", "посредством", "по причине", "в настоящее время", "на сегодняшний день", "в современном мире", "имеет место", "представляет собой", "в случае если", "с целью"];
  const EMOJI_RE = /\p{Extended_Pictographic}/gu;

  function count(text, words) {
    const low = text.toLowerCase();
    let n = 0;
    const found = [];
    for (const w of words) {
      const re = new RegExp(`(^|[^а-яёa-z])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "gi");
      const m = low.match(re);
      if (m) { n += m.length; found.push(w); }
    }
    return { n, found };
  }

  /** Анализ текста. Возвращает метрики, оценку 0..100 и подсказки. */
  function analyze(text, platform = "Instagram") {
    const t = String(text || "");
    const chars = [...t].length;
    const words = (t.match(/[\p{L}\p{N}'-]+/gu) || []).length;
    const sentences = Math.max(1, (t.match(/[.!?…]+(\s|$)/g) || []).length || (t.trim() ? 1 : 0));
    const avgSent = words / sentences;
    const emoji = (t.match(EMOJI_RE) || []).length;
    const tags = (t.match(/#[\p{L}\p{N}_]+/gu) || []).length;
    const paras = t.split(/\n\s*\n/).filter((p) => p.trim()).length;
    const firstLine = (t.trim().split("\n")[0] || "");
    const exclam = (t.match(/!/g) || []).length;
    const caps = (t.match(/\b[А-ЯЁA-Z]{4,}\b/g) || []).length;
    const water = count(t, WATER);
    const bureau = count(t, BUREAU);
    const hasCTA = CTA.test(t.split("\n").slice(-4).join(" ")) || CTA.test(t);
    const hasQuestion = /\?/.test(t);
    const hasNumber = /\d/.test(t);
    const youWe = ((t.match(/(^|[^а-яё])(вы|вас|вам|ваш|ты|тебя|тебе|твой|сіз|сен)(?=[^а-яё]|$)/gi) || []).length);
    const lim = LIMITS[platform] || {};

    const tips = [];
    let score = 100;
    const pen = (n, msg, kind = "warn") => { score -= n; tips.push({ kind, msg }); };
    const ok = (msg) => tips.push({ kind: "ok", msg });

    if (!chars) return { score: 0, tips: [{ kind: "warn", msg: "Вставьте текст для анализа." }], m: {} };
    if (lim.max && chars > lim.max) pen(25, `Текст длиннее лимита площадки: ${chars} из ${lim.max} символов — он обрежется.`, "bad");
    else if (lim.max) ok(`Длина в пределах лимита: ${chars} / ${lim.max}.`);
    if (lim.fold) {
      if ([...firstLine].length > lim.fold) pen(10, `Первая строка длиннее ${lim.fold} символов — хук спрячется под «ещё». Сократите начало.`);
      else ok("Хук помещается до «ещё».");
    }
    if ([...firstLine].length < 12 && chars > 200) pen(5, "Первая строка слишком короткая или пустая — начните с цепляющей фразы.");
    if (!hasCTA && chars > 80) pen(12, "Нет призыва к действию: скажите, что сделать — написать, перейти, заказать.");
    else if (hasCTA) ok("Есть призыв к действию.");
    if (avgSent > 22) pen(10, `Длинные предложения (в среднем ${avgSent.toFixed(0)} слов). Режьте до 10–15.`);
    if (chars > 400 && paras < 2) pen(10, "Сплошная простыня: разбейте текст на абзацы с пустыми строками.");
    const waterRate = words ? water.n / words : 0;
    if (waterRate > 0.04) pen(Math.min(15, Math.round(waterRate * 150)), `Много «воды» и пустых слов: ${water.found.slice(0, 6).join(", ")}.`);
    if (bureau.n) pen(Math.min(15, bureau.n * 4), `Канцелярит: ${bureau.found.slice(0, 6).join(", ")}. Пишите проще.`);
    if (exclam > 3) pen(5, `Много восклицательных знаков (${exclam}) — выглядит как крик.`);
    if (caps > 2) pen(5, "Много слов КАПСОМ — снижает доверие.");
    if (lim.tags && tags > lim.tags) pen(10, `Слишком много хэштегов: ${tags}, максимум ${lim.tags}.`, "bad");
    if (platform === "Instagram" && tags === 0 && chars > 100) pen(3, "Добавьте 5–12 хэштегов, включая локальные.");
    if (emoji > Math.max(8, words / 8)) pen(5, "Эмодзи слишком много — текст сложно читать.");
    if (!youWe && words > 30) pen(6, "Мало обращения к читателю («вы/ты») — текст звучит отстранённо.");
    if (!hasNumber && words > 50) pen(3, "Добавьте конкретику: цифры, цены, сроки.");
    if (hasQuestion) ok("Есть вопрос — повышает вовлечение.");

    score = Math.max(0, Math.min(100, Math.round(score)));
    const readMin = Math.max(1, Math.round(words / 180));
    return {
      score, tips,
      m: { chars, words, sentences, avgSent: avgSent.toFixed(1), emoji, tags, paras, readMin, water: water.n, bureau: bureau.n },
    };
  }

  // ---------- Калькуляторы ----------
  const CALCS = [
    { id: "romi", title: "ROMI", desc: "Окупаемость рекламы", fields: [["revenue", "Выручка с рекламы, ₸"], ["margin", "Маржинальность, %", 40], ["cost", "Расходы на рекламу, ₸"]],
      run: (v) => { const profit = v.revenue * v.margin / 100; const r = (profit - v.cost) / v.cost * 100; return [["ROMI", pct(r)], ["Валовая прибыль", tg(profit)], ["Чистыми после рекламы", tg(profit - v.cost)], [r >= 0 ? "✅ Реклама окупается" : "⚠️ Реклама в минусе", ""]]; } },
    { id: "cpl", title: "CPL / CPA / CAC", desc: "Стоимость лида и клиента", fields: [["cost", "Бюджет, ₸"], ["leads", "Заявок"], ["sales", "Продаж"]],
      run: (v) => [["CPL (цена заявки)", tg(v.cost / v.leads)], ["CAC (цена клиента)", tg(v.cost / v.sales)], ["Конверсия заявка → продажа", pct(v.sales / v.leads * 100)]] },
    { id: "ctr", title: "CTR и конверсия", desc: "Эффективность объявления и сайта", fields: [["shows", "Показов"], ["clicks", "Кликов"], ["leads", "Заявок"], ["cost", "Бюджет, ₸"]],
      run: (v) => [["CTR", pct(v.clicks / v.shows * 100)], ["CPC (цена клика)", tg(v.cost / v.clicks)], ["CPM (1000 показов)", tg(v.cost / v.shows * 1000)], ["CR (клик → заявка)", pct(v.leads / v.clicks * 100)]] },
    { id: "ltv", title: "LTV", desc: "Ценность клиента за всё время", fields: [["check", "Средний чек, ₸"], ["freq", "Покупок в месяц"], ["months", "Сколько месяцев остаётся клиентом"], ["margin", "Маржинальность, %", 40], ["cac", "CAC, ₸ (необязательно)", 0]],
      run: (v) => { const ltv = v.check * v.freq * v.months; const prof = ltv * v.margin / 100; const out = [["LTV (выручка)", tg(ltv)], ["LTV (прибыль)", tg(prof)]]; if (v.cac) out.push(["LTV / CAC", (prof / v.cac).toFixed(2) + (prof / v.cac >= 3 ? " ✅ отлично" : prof / v.cac >= 1 ? " — норм, но мало" : " ⚠️ убыточно")]); return out; } },
    { id: "drr", title: "ДРР", desc: "Доля рекламных расходов (маркетплейсы)", fields: [["cost", "Расходы на рекламу, ₸"], ["revenue", "Выручка, ₸"]],
      run: (v) => { const r = v.cost / v.revenue * 100; return [["ДРР", pct(r)], [r < 10 ? "✅ Хорошо" : r < 20 ? "Нормально" : "⚠️ Высокая доля", ""]]; } },
    { id: "budget", title: "Бюджет от цели", desc: "Сколько нужно вложить ради N продаж", fields: [["sales", "Нужно продаж"], ["cr2", "Конверсия заявка → продажа, %", 20], ["cr1", "Конверсия клик → заявка, %", 5], ["cpc", "Цена клика, ₸", 60]],
      run: (v) => { const leads = v.sales / (v.cr2 / 100); const clicks = leads / (v.cr1 / 100); const b = clicks * v.cpc; return [["Нужно заявок", fmt(leads)], ["Нужно кликов", fmt(clicks)], ["Бюджет", tg(b)], ["Цена одной продажи", tg(b / v.sales)]]; } },
    { id: "unit", title: "Юнит-экономика", desc: "Прибыль с одного заказа", fields: [["price", "Цена продажи, ₸"], ["cogs", "Себестоимость, ₸"], ["fee", "Комиссия площадки / эквайринг, %", 12], ["delivery", "Доставка и упаковка, ₸", 0], ["cac", "Реклама на 1 заказ, ₸", 0]],
      run: (v) => { const fee = v.price * v.fee / 100; const p = v.price - v.cogs - fee - v.delivery - v.cac; return [["Комиссия", tg(fee)], ["Прибыль с заказа", tg(p)], ["Маржа", pct(p / v.price * 100)], [p > 0 ? "✅ В плюсе" : "⚠️ Каждый заказ в минус", ""]]; } },
    { id: "er", title: "ER — вовлечённость", desc: "Engagement rate поста или аккаунта", fields: [["likes", "Лайков"], ["comments", "Комментариев"], ["saves", "Сохранений и репостов", 0], ["base", "Подписчиков или охват"]],
      run: (v) => { const er = (v.likes + v.comments + v.saves) / v.base * 100; return [["ER", pct(er)], [er >= 3 ? "✅ Хорошая вовлечённость" : er >= 1 ? "Средне" : "⚠️ Низкая вовлечённость", ""]]; } },
  ];
  const fmt = (n) => (isFinite(n) ? Math.round(n).toLocaleString("ru-RU") : "—");
  const tg = (n) => (isFinite(n) ? `${Math.round(n).toLocaleString("ru-RU")} ₸` : "—");
  const pct = (n) => (isFinite(n) ? `${n.toFixed(n < 10 ? 2 : 1)}%` : "—");

  // ---------- Праздники и инфоповоды Казахстана ----------
  // [месяц, день, название, тип]  тип: gov - государственный, mkt - маркетинговый
  const FIXED = [
    [1, 1, "Новый год", "gov"], [1, 2, "Новый год", "gov"], [1, 7, "Рождество", "gov"],
    [2, 14, "День влюблённых", "mkt"], [3, 8, "Международный женский день", "gov"],
    [3, 21, "Наурыз мейрамы", "gov"], [3, 22, "Наурыз мейрамы", "gov"], [3, 23, "Наурыз мейрамы", "gov"],
    [4, 1, "День смеха", "mkt"], [4, 12, "День космонавтики", "mkt"],
    [5, 1, "День единства народа Казахстана", "gov"], [5, 7, "День защитника Отечества", "gov"], [5, 9, "День Победы", "gov"],
    [6, 1, "День защиты детей", "mkt"], [7, 6, "День столицы", "gov"],
    [8, 30, "День Конституции", "gov"], [9, 1, "День знаний", "mkt"],
    [10, 25, "День Республики", "gov"], [11, 11, "Распродажа 11.11", "mkt"],
    [12, 16, "День Независимости", "gov"], [12, 31, "Канун Нового года", "mkt"],
  ];
  // Курбан айт - по лунному календарю, даты на ближайшие годы
  const KURBAN = { 2025: [6, 6], 2026: [5, 27], 2027: [5, 16], 2028: [5, 5] };

  function nthWeekday(year, month, weekday, n) { // n=-1 - последний
    if (n > 0) {
      const d = new Date(year, month - 1, 1);
      const shift = (weekday - d.getDay() + 7) % 7;
      return new Date(year, month - 1, 1 + shift + (n - 1) * 7);
    }
    const d = new Date(year, month, 0);
    const shift = (d.getDay() - weekday + 7) % 7;
    return new Date(year, month - 1, d.getDate() - shift);
  }
  const iso = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;

  function holidays(year) {
    const out = FIXED.map(([m, d, name, type]) => ({ date: iso(new Date(year, m - 1, d)), name, type }));
    if (KURBAN[year]) out.push({ date: iso(new Date(year, KURBAN[year][0] - 1, KURBAN[year][1])), name: "Курбан айт", type: "gov" });
    out.push({ date: iso(nthWeekday(year, 10, 0, 1)), name: "День учителя", type: "mkt" });
    out.push({ date: iso(nthWeekday(year, 11, 5, -1)), name: "Чёрная пятница", type: "mkt" });
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }
  function holidaysBetween(fromIso, toIso) {
    const y1 = +fromIso.slice(0, 4), y2 = +toIso.slice(0, 4);
    const all = [];
    for (let y = y1; y <= y2; y++) all.push(...holidays(y));
    return all.filter((h) => h.date >= fromIso && h.date <= toIso);
  }

  MK.analyzer = { LIMITS, analyze, CALCS, holidaysBetween, iso };
})();
