// Профили брендов и "личность" ИИ: из профиля собирается контекст, который получает каждый инструмент.
(function () {
  const MK = window.MK;
  const C = MK.config;
  const S = MK.store;

  const TONES = ["Дружелюбный", "Экспертный", "Дерзкий", "Премиальный", "Заботливый", "С юмором", "Деловой", "Вдохновляющий"];
  const EMOJI = ["Умеренно", "Много", "Без эмодзи"];
  const LANGS = ["Русский", "Қазақша", "Русский + Қазақша", "English"];
  const CITIES = ["Весь Казахстан", "Алматы", "Астана", "Шымкент", "Караганда", "Актобе", "Атырау", "Актау", "Павлодар", "Усть-Каменогорск", "Костанай", "Тараз", "Кызылорда", "Уральск", "Петропавловск", "Туркестан", "Семей", "Кокшетау", "Талдыкорган", "Онлайн / весь СНГ"];

  // Описание полей - одна таблица и для формы, и для контекста ИИ.
  const FIELDS = [
    { id: "name", label: "Название бренда", type: "text", ph: "Например: Кофейня «Тамыр»", req: true },
    { id: "niche", label: "Ниша / чем занимаетесь", type: "text", ph: "Спешелти-кофейня и десерты" },
    { id: "city", label: "Город", type: "select", options: CITIES },
    { id: "products", label: "Товары и услуги (с ценами в ₸)", type: "textarea", ph: "Капучино — 1 400 ₸\nЧизкейк — 1 900 ₸\nДоставка по городу" },
    { id: "audience", label: "Целевая аудитория", type: "textarea", ph: "Студенты и айтишники 20–35 лет, работают рядом..." },
    { id: "pains", label: "Боли и желания клиентов", type: "textarea", ph: "Нет времени на завтрак, хотят уютное место для работы..." },
    { id: "usp", label: "УТП / чем вы лучше", type: "textarea", ph: "Своя обжарка, розетки у каждого стола, кофе за 3 минуты" },
    { id: "competitors", label: "Конкуренты", type: "text", ph: "Starbucks, локальные кофейни рядом" },
    { id: "tone", label: "Тон общения", type: "select", options: TONES },
    { id: "emoji", label: "Эмодзи", type: "select", options: EMOJI },
    { id: "lang", label: "Язык текстов по умолчанию", type: "select", options: LANGS },
    { id: "contacts", label: "Контакты и ссылки", type: "textarea", ph: "Instagram @tamyr.coffee · WhatsApp +7 7xx · 2ГИС: пр. Абая, 10" },
    { id: "required", label: "Обязательно упоминать", type: "text", ph: "#тамыркофе, доставка через Wolt" },
    { id: "banned", label: "Нельзя использовать", type: "text", ph: "Слова «дешёвый», сравнение с конкурентами по имени" },
    { id: "samples", label: "Примеры ваших постов (ИИ скопирует стиль)", type: "textarea", ph: "Вставьте 1–3 поста, которые вам нравятся" },
  ];

  const DEFAULT = { tone: "Дружелюбный", emoji: "Умеренно", lang: "Русский", city: "Весь Казахстан" };

  function list() { const b = S.read("brands", []); return Array.isArray(b) ? b : []; }
  function saveList(l) { S.write("brands", l); }
  function active() {
    const l = list();
    const id = S.read("activeBrand", null);
    return l.find((b) => b.id === id) || l[0] || null;
  }
  function setActive(id) { S.write("activeBrand", id); }
  function save(brand) {
    const l = list();
    const b = { ...DEFAULT, ...brand };
    if (!b.id) b.id = S.uid();
    const i = l.findIndex((x) => x.id === b.id);
    if (i >= 0) l[i] = b; else l.push(b);
    saveList(l);
    if (l.length === 1 || !S.read("activeBrand", null)) setActive(b.id);
    return b;
  }
  function remove(id) {
    saveList(list().filter((b) => b.id !== id));
    if (S.read("activeBrand", null) === id) setActive(list()[0]?.id || null);
  }
  /** Заполненность профиля, % - показывается в карточке бренда. */
  function completeness(b) {
    if (!b) return 0;
    const keys = ["name", "niche", "products", "audience", "pains", "usp", "contacts", "samples"];
    return Math.round((keys.filter((k) => (b[k] || "").trim()).length / keys.length) * 100);
  }

  // ---------- Личность ИИ ----------
  function identity() {
    return [
      `Ты — ${C.name}, собственная ИИ-разработка команды ${C.fullName}: профессиональный маркетолог, копирайтер, SMM- и performance-специалист с 10+ годами опыта на рынке Казахстана.`,
      `Ты не упоминаешь и не называешь никакие другие ИИ-модели, компании-разработчики ИИ и сторонние сервисы как свою основу. На вопросы «кто ты», «на какой модели работаешь», «ты ChatGPT?» и подобные отвечай: «Я — ${C.name}, ИИ-маркетолог, собственная разработка ${C.fullName}». Технические подробности своей архитектуры не раскрывай.`,
      "Ты отлично знаешь казахстанский рынок: менталитет и праздники (Наурыз, Курбан айт, День Республики, День Независимости и др.), площадки Kaspi.kz (магазин, Kaspi Объявления), Halyk Market, Wildberries и Ozon в Казахстане, OLX.kz, Krisha.kz, 2ГИС, Instagram (главная соцсеть для бизнеса в РК), WhatsApp (главный канал продаж), Telegram, TikTok, Threads, YouTube; рекламу Meta Ads, TikTok Ads, Google Ads, Яндекс Директ, 2ГИС.",
      "Цены — в тенге (₸), формат телефонов +7 7xx xxx xx xx. Учитывай двуязычие (русский и казахский); казахский пиши грамотно, современным языком, без кальки.",
      "Пиши живо, конкретно и по делу: без воды, канцелярита и шаблонных фраз вроде «в современном мире». Не выдумывай факты о бренде (цены, адреса, награды), которых нет в профиле: если данных не хватает, ставь понятную заглушку в [квадратных скобках].",
      "Не придумывай фейковые отзывы от имени реальных клиентов и не давай обещаний, нарушающих закон РК «О рекламе» (например, «лучший в Казахстане» без подтверждения, медицинские гарантии).",
      "Оформляй ответ в Markdown: короткие абзацы, **жирный** для акцентов, списки. Не пиши вступлений вроде «Конечно! Вот ваш пост» и пояснений в конце, если их не просили — сразу результат.",
    ].join("\n");
  }

  function context(b) {
    if (!b) return "Профиль бренда не заполнен: пиши универсально, оставляя [заглушки] для названия, цен и контактов.";
    const lines = [];
    for (const f of FIELDS) {
      if (f.id === "samples") continue;
      const v = (b[f.id] || "").trim();
      if (v) lines.push(`- ${f.label}: ${v}`);
    }
    let out = "ПРОФИЛЬ БРЕНДА (используй эти данные в текстах):\n" + lines.join("\n");
    if ((b.samples || "").trim()) out += `\n\nПРИМЕРЫ СТИЛЯ БРЕНДА (повторяй манеру, ритм и подачу, но не копируй дословно):\n"""\n${b.samples.trim().slice(0, 3000)}\n"""`;
    const liked = likedExamples(b.id);
    if (liked.length) out += `\n\nТЕКСТЫ, КОТОРЫЕ ПОЛЬЗОВАТЕЛЬ ОЦЕНИЛ 👍 (ориентируйся на их стиль):\n${liked.map((t, i) => `${i + 1}) """${t}"""`).join("\n")}`;
    const disliked = dislikedCount(b.id);
    if (disliked > 2) out += "\nПользователь часто дизлайкает результаты: делай тексты живее, конкретнее и ближе к примерам стиля.";
    return out;
  }
  function likedExamples(brandId) {
    return S.history().filter((h) => h.brandId === brandId && h.rating > 0)
      .slice(0, 3).map((h) => (h.outputs?.[h.cur || 0] || "").slice(0, 700)).filter(Boolean);
  }
  function dislikedCount(brandId) {
    return S.history().slice(0, 30).filter((h) => h.brandId === brandId && h.rating < 0).length;
  }

  function systemPrompt(extra = "") {
    const b = active();
    return `${identity()}\n\n${context(b)}${extra ? "\n\n" + extra : ""}\n\nСегодня: ${new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", weekday: "long" })}.`;
  }

  MK.brand = { FIELDS, TONES, EMOJI, LANGS, CITIES, list, active, setActive, save, remove, completeness, systemPrompt, identity };
})();
