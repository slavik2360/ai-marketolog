// Каркас приложения: раскладка (боковое меню / нижняя панель), роутер по #хэшу и все экраны.
(function () {
  const MK = window.MK;
  const C = MK.config;
  const S = MK.store;
  const { h, icon, logo, md, plain, toast, copy, micButton, errorBox, avatar, resultCard, feedCard, scoreRing } = MK.ui;

  // ---------- Тема ----------
  function applyTheme() {
    const t = MK.core.getSettings().theme;
    if (t === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    const dark = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1a1918" : "#faf9f5");
  }

  // ---------- Раскладка ----------
  const NAV = [
    ["", "home", "Главная"], ["create", "plus", "Создать"], ["tools", "grid", "Инструменты"], ["chat", "chat", "Чат с маркетологом"],
    ["plan", "calendar", "Контент-план"], ["lab", "chart", "Лаборатория"], ["library", "bookmark", "Библиотека"],
    ["brand", "brief", "Мои бренды"], ["settings", "sliders", "Настройки"],
  ];
  const TABS = [["", "home", "Главная"], ["tools", "grid", "Инструменты"], ["create", "plus", ""], ["plan", "calendar", "План"], ["profile", "user", "Профиль"]];

  const view = h("div", { id: "view" });
  const side = h("aside", { class: "side" });
  const right = h("aside", { class: "right" });
  const tabbar = h("nav", { class: "tabbar" });
  const topbar = h("header", { class: "topbar" });

  function coreBadge() {
    const ready = MK.core.isReady();
    return h("a", { href: "#settings", class: "core-badge " + (ready ? "on" : "") }, h("i"), ready ? "Ядро активно" : "Ядро не активировано");
  }
  function renderChrome(route) {
    const root = route.split("/")[0];
    side.replaceChildren(
      h("a", { href: "#", class: "brandline" }, logo(34), h("div", null, h("b", null, C.fullName), h("small", null, "ИИ-маркетолог"))),
      h("nav", { class: "side-nav" }, NAV.map(([r, ic, label]) => h("a", { href: "#" + r, class: root === r ? "on" : "" }, icon(ic, 20), label))),
      h("div", { class: "side-foot" }, coreBadge(), h("small", { class: "muted" }, `v${C.version}`)));
    tabbar.replaceChildren(...TABS.map(([r, ic, label]) =>
      h("a", { href: "#" + r, class: (r === "create" ? "tab-plus " : "") + (root === r || (r === "profile" && ["brand", "settings", "library", "lab"].includes(root)) ? "on" : "") }, icon(ic, r === "create" ? 26 : 22), label ? h("span", null, label) : null)));
    topbar.replaceChildren(
      h("a", { href: "#", class: "brandline" }, logo(30), h("b", null, C.name)),
      h("span", { class: "sp" }),
      h("a", { href: "#lab", class: "icon-btn", title: "Лаборатория" }, icon("chart", 22)),
      h("a", { href: "#chat", class: "icon-btn", title: "Чат" }, icon("chat", 22)));
    renderRight();
  }
  function renderRight() {
    const b = MK.brand.active();
    const today = MK.analyzer.iso(new Date());
    const future = MK.analyzer.iso(new Date(Date.now() + 45 * 864e5));
    const hol = MK.analyzer.holidaysBetween(today, future).filter((x, i, a) => a.findIndex((y) => y.name === x.name) === i).slice(0, 5);
    right.replaceChildren(
      brandMini(b),
      h("div", { class: "card pad" }, h("h4", null, "📅 Ближайшие инфоповоды"),
        hol.length ? h("ul", { class: "hol" }, hol.map((x) => h("li", null, h("span", { class: "hol-d" }, fmtDate(x.date)), x.name))) : h("p", { class: "muted" }, "В ближайшие недели праздников нет."),
        h("a", { href: "#plan", class: "link" }, "Открыть контент-план →")),
      h("div", { class: "card pad tip" }, h("h4", null, "💡 Совет дня"), h("p", null, TIPS[new Date().getDate() % TIPS.length])));
  }
  const TIPS = [
    "Первая строка решает всё: в Instagram видно только ~125 символов до «ещё».",
    "Ставьте 👍 удачным текстам — ИИ подстроится под ваш стиль.",
    "Видео до 30 секунд с хуком в первые 2 секунды набирают больше охвата.",
    "В Казахстане клиенты охотнее пишут в WhatsApp — давайте ссылку wa.me в каждом посте.",
    "Двуязычные посты (рус + қаз) расширяют аудиторию и повышают доверие.",
    "Отвечайте на отзывы в 2ГИС в течение суток — это влияет на позиции в выдаче.",
    "Рассрочка Kaspi в оффере часто поднимает конверсию дорогих товаров.",
    "Публикуйте регулярно: 3 поста в неделю стабильно лучше, чем 10 за один день.",
    "Проверяйте тексты в Лаборатории перед публикацией — оценка подскажет слабые места.",
    "Один хороший пост можно превратить в карусель, Reels и рассылку — инструмент «Один текст → все площадки».",
  ];
  const fmtDate = (iso) => new Date(iso + "T00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "short" });

  function brandMini(b) {
    if (!b) return h("a", { href: "#brand/new", class: "card pad brand-mini empty" }, h("b", null, "＋ Создайте профиль бренда"), h("small", null, "ИИ будет писать под ваш бизнес"));
    const pct = MK.brand.completeness(b);
    return h("div", { class: "card pad brand-mini" },
      h("div", { class: "row" }, avatar(b, 44), h("div", null, h("b", null, b.name), h("small", null, b.niche || "Ниша не указана"))),
      h("div", { class: "meter" }, h("i", { style: { width: pct + "%" } })),
      h("small", { class: "muted" }, `Профиль заполнен на ${pct}%`),
      h("div", { class: "row gap" }, h("a", { href: `#brand/edit/${b.id}`, class: "btn ghost sm" }, icon("edit", 15), "Изменить"),
        MK.brand.list().length > 1 ? h("a", { href: "#brand", class: "btn ghost sm" }, "Сменить") : null));
  }

  // ---------- Общие куски экранов ----------
  function pageHead(title, sub, back) {
    return h("div", { class: "page-head" },
      back ? h("a", { href: back, class: "icon-btn" }, icon("back", 22)) : null,
      h("div", null, h("h1", null, title), sub ? h("p", { class: "muted" }, sub) : null));
  }
  function notReadyCard() {
    if (MK.core.isReady()) return null;
    return h("div", { class: "card pad notice" }, h("b", null, "🔑 Активируйте ядро " + C.name),
      h("p", null, "Чтобы генерировать тексты, введите ключ активации в настройках. Офлайн-инструменты (анализ текста, калькуляторы) работают и без него."),
      h("a", { href: "#settings", class: "btn sm" }, "Перейти в настройки"));
  }

  /** Форма по описанию полей. get() возвращает значения или null, если не заполнены обязательные. */
  function buildForm(fields, init = {}) {
    const getters = {};
    const el = h("div", { class: "form" });
    for (const f of fields) {
      const val = init[f.id] ?? f.def;
      let input, wrap;
      if (f.type === "textarea") {
        input = h("textarea", { class: "inp", rows: 4, placeholder: f.ph || "", value: val || "" });
        const mic = micButton(input);
        wrap = h("div", { class: "ta-wrap" }, input, mic);
        getters[f.id] = () => input.value.trim();
      } else if (f.type === "select") {
        input = h("select", { class: "inp" }, f.options.map((o) => h("option", { value: o, selected: o === val }, o)));
        getters[f.id] = () => input.value;
      } else if (f.type === "number") {
        input = h("input", { class: "inp", type: "number", inputmode: "numeric", min: f.min, max: f.max, value: val ?? "" });
        getters[f.id] = () => { const n = Number(input.value); return Math.min(f.max ?? 1e12, Math.max(f.min ?? 0, isFinite(n) && input.value !== "" ? n : f.def || 0)); };
      } else if (f.type === "chips") {
        const sel = new Set(Array.isArray(val) ? val : []);
        input = h("div", { class: "chips" }, f.options.map((o) => {
          const b = h("button", { type: "button", class: "chip" + (sel.has(o) ? " on" : "") }, o);
          b.onclick = () => { sel.has(o) ? sel.delete(o) : sel.add(o); b.classList.toggle("on"); };
          return b;
        }));
        getters[f.id] = () => [...sel];
      } else if (f.type === "image") {
        let data = null;
        const prev = h("div", { class: "img-prev" }, icon("image", 30), h("span", null, "Нажмите, чтобы выбрать фото"));
        const file = h("input", { type: "file", accept: "image/*", hidden: true });
        file.onchange = async () => {
          if (!file.files[0]) return;
          try {
            data = await MK.ui.imageToDataUrl(file.files[0]);
            prev.replaceChildren(h("img", { src: data, alt: "" }));
          } catch (e) { toast(e.message, "bad"); }
        };
        input = h("label", { class: "img-pick" }, prev, file);
        getters[f.id] = () => data;
      } else {
        input = h("input", { class: "inp", type: "text", placeholder: f.ph || "", value: val || "" });
        getters[f.id] = () => input.value.trim();
      }
      el.append(h("div", { class: "field" + (f.type === "textarea" || f.type === "chips" || f.type === "image" ? " wide" : "") },
        h("label", null, f.label, f.req ? h("i", { class: "req" }, " *") : null), wrap || input));
    }
    function get() {
      const v = {};
      for (const f of fields) {
        v[f.id] = getters[f.id]();
        if (f.req && (!v[f.id] || (Array.isArray(v[f.id]) && !v[f.id].length))) { toast(`Заполните поле «${f.label}»`, "bad"); return null; }
      }
      return v;
    }
    return { el, get };
  }

  // ======================== ЭКРАНЫ ========================
  const SHORT = { post: "Пост", multipost: "Все сети", carousel: "Карусель", reels: "Reels", ideas: "Идеи", product: "Kaspi", photo: "По фото", target: "Таргет", landing: "Лендинг", persona: "ЦА", strategy: "Стратегия", rewrite: "Улучшить" };
  const views = {};

  // ---------- Главная ----------
  views[""] = () => {
    const b = MK.brand.active();
    const hr = new Date().getHours();
    const hello = hr < 5 ? "Доброй ночи" : hr < 12 ? "Доброе утро" : hr < 18 ? "Добрый день" : "Добрый вечер";
    const hot = MK.tools.TOOLS.filter((t) => t.hot);
    const recent = S.history().slice(0, 6);
    return [
      h("div", { class: "hello" }, h("h1", null, `${hello}${b ? ", " + b.name : ""} 👋`), h("p", { class: "muted" }, "Что создадим сегодня?")),
      h("div", { class: "stories" }, hot.map((t) => h("a", { href: `#tool/${t.id}`, class: "story" }, h("span", { class: "story-ring" }, h("span", null, t.icon)), h("small", null, SHORT[t.id] || t.title.split(" ")[0])))),
      notReadyCard(),
      !b ? h("a", { href: "#brand/new", class: "card pad onboard" }, h("div", { class: "onb-ico" }, "🏪"), h("div", null, h("b", null, "Расскажите о своём бизнесе"), h("p", null, "Заполните профиль бренда за 2 минуты — и каждый текст будет звучать как ваш.")), icon("back", 20, "flip")) : null,
      quickComposer(),
      ideaCard(),
      h("div", { class: "section-head" }, h("h3", null, "Ваша лента"), recent.length ? h("a", { href: "#library", class: "link" }, "Все →") : null),
      recent.length ? recent.map(feedCard) : h("div", { class: "card pad empty-feed" }, h("p", null, "Здесь появятся ваши посты, описания и идеи."), h("a", { href: "#tools", class: "btn sm" }, "Выбрать инструмент")),
    ];
  };

  function quickComposer(compact) {
    const ta = h("textarea", { class: "inp", rows: compact ? 3 : 2, placeholder: "Опишите задачу: «Пост про скидку 20% на выходных» или «5 идей Reels для кофейни»…" });
    const out = h("div");
    const go = () => {
      const q = ta.value.trim();
      if (!q) return toast("Напишите, что нужно", "bad");
      const item = { toolId: "quick", title: q.length > 50 ? q.slice(0, 50) + "…" : q, task: q, values: {}, outputs: [], cur: 0 };
      const card = resultCard(item);
      out.prepend(card.el);
      card.run([{ role: "system", content: MK.brand.systemPrompt() }, { role: "user", content: q }], { userText: q });
      ta.value = "";
    };
    ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) go(); });
    return h("div", null,
      h("div", { class: "card composer" }, avatar(MK.brand.active(), 40),
        h("div", { class: "ta-wrap grow" }, ta, micButton(ta)),
        h("button", { class: "btn round", title: "Создать", onclick: go }, icon("spark", 20))),
      out);
  }

  function ideaCard() {
    const b = MK.brand.active();
    const today = MK.analyzer.iso(new Date());
    const saved = S.read("idea", null);
    const fresh = saved && saved.date === today && saved.brandId === (b?.id || null) ? saved.text : "";
    const body = h("div", { class: "md", html: fresh ? md(fresh) : "" });
    const card = h("div", { class: "card pad idea" }, h("div", { class: "row" }, h("h3", null, "✨ Идея дня"), h("span", { class: "sp" })), body);
    const actions = h("div", { class: "row gap" });
    card.append(actions);
    const renderActions = (text) => actions.replaceChildren(
      text ? h("a", { class: "btn sm", href: "#tool/post", onclick: () => { MK.prefill = { toolId: "post", values: { topic: plain(text) } }; } }, icon("edit", 15), "Написать пост") : null,
      h("button", { class: "btn ghost sm", onclick: gen }, icon("refresh", 15), text ? "Другая идея" : "Получить идею"));
    async function gen() {
      if (!MK.core.isReady()) return (location.hash = "#settings");
      body.innerHTML = '<div class="typing"><i></i><i></i><i></i></div>';
      actions.replaceChildren();
      const hol = MK.analyzer.holidaysBetween(today, MK.analyzer.iso(new Date(Date.now() + 14 * 864e5))).map((x) => `${x.date} ${x.name}`).join("; ");
      const q = `Предложи ОДНУ свежую идею поста на сегодня для бренда. Учитывай день недели, сезон и ближайшие праздники (${hol || "нет"}). Формат ответа: **Хук-заголовок** (1 строка), затем 2–3 предложения о чём пост, затем строка «Формат: … · Площадка: …». Без вступлений.`;
      try {
        const t = await MK.core.complete([{ role: "system", content: MK.brand.systemPrompt() }, { role: "user", content: q }], { onDelta: (x) => { body.innerHTML = md(x); } });
        S.write("idea", { date: today, brandId: b?.id || null, text: t });
        body.innerHTML = md(t);
        renderActions(t);
      } catch (e) { body.replaceChildren(errorBox(e, gen)); renderActions(""); }
    }
    renderActions(fresh);
    return card;
  }

  // ---------- Создать ----------
  views.create = () => [
    pageHead("Создать", "Опишите задачу своими словами или выберите готовый формат"),
    notReadyCard(),
    quickComposer(true),
    h("div", { class: "section-head" }, h("h3", null, "Популярное")),
    h("div", { class: "tool-grid" }, MK.tools.TOOLS.filter((t) => t.hot).map(toolTile)),
    h("a", { href: "#tools", class: "btn ghost wide" }, "Все инструменты →"),
  ];

  // ---------- Инструменты ----------
  function toolTile(t) {
    return h("a", { href: `#tool/${t.id}`, class: "card tool" }, h("span", { class: "tool-ico" }, t.icon), h("div", null, h("b", null, t.title), h("small", null, t.desc)));
  }
  views.tools = () => {
    const search = h("input", { class: "inp", type: "search", placeholder: `Поиск среди ${MK.tools.TOOLS.length} инструментов…` });
    let cat = "all";
    const catBar = h("div", { class: "chips scroll" });
    const list = h("div");
    const draw = () => {
      const q = search.value.trim().toLowerCase();
      catBar.replaceChildren(...[{ id: "all", title: "Все", icon: "⚡" }, ...MK.tools.CATS].map((c) =>
        h("button", { class: "chip" + (cat === c.id ? " on" : ""), onclick: () => { cat = c.id; draw(); } }, `${c.icon} ${c.title}`)));
      list.replaceChildren();
      for (const c of MK.tools.CATS) {
        if (cat !== "all" && cat !== c.id) continue;
        const items = MK.tools.TOOLS.filter((t) => t.cat === c.id && (!q || (t.title + " " + t.desc).toLowerCase().includes(q)));
        if (!items.length) continue;
        list.append(h("h3", { class: "cat-title" }, `${c.icon} ${c.title}`), h("div", { class: "tool-grid" }, items.map(toolTile)));
      }
      if (!list.children.length) list.append(h("p", { class: "muted center" }, "Ничего не найдено. Попробуйте «Создать» — там можно описать задачу своими словами."));
    };
    search.oninput = draw;
    draw();
    return [pageHead("Инструменты", "Всё для маркетинга в одном месте"), h("div", { class: "search" }, icon("search", 18), search), catBar, list];
  };

  // ---------- Инструмент ----------
  views.tool = (id) => {
    const tool = MK.tools.byId(id);
    if (!tool) return [pageHead("Инструмент не найден", null, "#tools")];
    const pre = MK.prefill?.toolId === id ? MK.prefill.values : {};
    MK.prefill = null;
    const form = buildForm(MK.tools.fieldsOf(tool), pre);
    const out = h("div", { class: "results" });
    const btn = h("button", { class: "btn big" }, icon("spark", 20), "Сгенерировать");
    btn.onclick = () => {
      const v = form.get();
      if (!v) return;
      const task = MK.tools.taskOf(tool, v);
      const { image, ...values } = v;
      const item = { toolId: tool.id, title: tool.title, task, values, outputs: [], cur: 0 };
      const card = resultCard(item);
      out.prepend(card.el);
      card.el.scrollIntoView({ behavior: "smooth", block: "start" });
      const content = image ? [{ type: "text", text: task }, { type: "image_url", image_url: { url: image } }] : task;
      card.run([{ role: "system", content: MK.brand.systemPrompt() }, { role: "user", content }], { vision: Boolean(image), userText: task });
    };
    const prev = S.history().filter((x) => x.toolId === id).slice(0, 3);
    return [
      pageHead(`${tool.icon} ${tool.title}`, tool.desc, "#tools"),
      notReadyCard(),
      h("div", { class: "card pad" }, form.el, btn,
        h("small", { class: "muted hint" }, MK.brand.active() ? `Пишем для бренда «${MK.brand.active().name}»` : "Совет: заполните профиль бренда — тексты станут точнее")),
      out,
      prev.length ? [h("div", { class: "section-head" }, h("h3", null, "Раньше в этом инструменте")), prev.map(feedCard)] : null,
    ];
  };

  // ---------- Результат из библиотеки ----------
  views.item = (id) => {
    const item = S.getItem(id);
    if (!item) return [pageHead("Не найдено", "Запись удалена", "#library")];
    const card = resultCard(item, { onDelete: () => { S.removeItem(id); toast("Удалено"); location.hash = "#library"; } });
    const back = h("a", { class: "btn ghost sm", href: `#tool/${item.toolId}`, onclick: () => { MK.prefill = { toolId: item.toolId, values: item.values }; } }, icon("refresh", 15), "Открыть с теми же настройками");
    return [pageHead(item.title || "Результат", null, "#library"), card.el, MK.tools.byId(item.toolId) ? back : null];
  };

  // ---------- Библиотека ----------
  views.library = () => {
    let tab = "all";
    const search = h("input", { class: "inp", type: "search", placeholder: "Поиск по текстам…" });
    const bar = h("div", { class: "seg" });
    const list = h("div");
    const draw = () => {
      bar.replaceChildren(...[["all", "Все"], ["fav", "⭐ Избранное"], ["liked", "👍 Понравилось"]].map(([k, l]) => h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; draw(); } }, l)));
      const q = search.value.trim().toLowerCase();
      const items = S.history().filter((x) => (tab === "fav" ? x.fav : tab === "liked" ? x.rating > 0 : true) && (!q || ((x.title || "") + " " + (x.outputs || []).join(" ")).toLowerCase().includes(q)));
      list.replaceChildren(...(items.length ? items.slice(0, 100).map(feedCard) : [h("p", { class: "muted center" }, "Пока пусто.")]));
    };
    search.oninput = draw;
    draw();
    return [pageHead("Библиотека", `${S.history().length} материалов на этом устройстве`), h("div", { class: "search" }, icon("search", 18), search), bar, list];
  };

  // ---------- Чат ----------
  views.chat = () => {
    let msgs = S.read("chat", []);
    if (!Array.isArray(msgs)) msgs = [];
    const list = h("div", { class: "chat-list" });
    const ta = h("textarea", { class: "inp", rows: 1, placeholder: "Спросите о маркетинге…" });
    let ctl = null;
    const sendBtn = h("button", { class: "btn round", title: "Отправить" }, icon("send", 18));
    const SUGG = ["Почему у меня падают охваты в Instagram?", "Как продвигать бизнес в Алматы с бюджетом 100 000 ₸?", "Что постить, если нечего постить?", "Как поднять конверсию в WhatsApp?", "Разбери мою воронку продаж", "Как работать с блогерами в Казахстане?"];
    const bubble = (m) => h("div", { class: "msg " + m.role },
      m.role === "assistant" ? logo(28) : null,
      h("div", { class: "bub md", html: m.role === "assistant" ? md(m.content) : MK.ui.esc(m.content).replace(/\n/g, "<br>") },
      ),
      m.role === "assistant" && m.content ? h("button", { class: "icon-btn tiny", title: "Копировать", onclick: () => copy(plain(m.content)) }, icon("copy", 14)) : null);
    const draw = () => {
      list.replaceChildren();
      if (!msgs.length) {
        list.append(h("div", { class: "chat-empty" }, logo(56), h("h3", null, `Привет! Я ${C.name}`), h("p", { class: "muted" }, "Ваш ИИ-маркетолог. Спросите про продвижение, рекламу, контент или продажи — отвечу с учётом вашего бизнеса."),
          h("div", { class: "chips center" }, SUGG.map((s) => h("button", { class: "chip", onclick: () => { ta.value = s; send(); } }, s)))));
      } else msgs.forEach((m) => list.append(bubble(m)));
      list.scrollTop = list.scrollHeight;
      window.scrollTo(0, document.body.scrollHeight);
    };
    async function send() {
      if (ctl) { ctl.abort(); return; }
      const q = ta.value.trim();
      if (!q) return;
      ta.value = ""; ta.style.height = "";
      msgs.push({ role: "user", content: q });
      draw();
      const live = { role: "assistant", content: "" };
      const node = bubble(live);
      node.querySelector(".bub").innerHTML = '<div class="typing"><i></i><i></i><i></i></div>';
      list.append(node);
      window.scrollTo(0, document.body.scrollHeight);
      ctl = new AbortController();
      sendBtn.replaceChildren(icon("stop", 18));
      const history = msgs.slice(-20);
      const sys = MK.brand.systemPrompt("РЕЖИМ: свободная консультация в чате. Отвечай как опытный маркетолог-наставник: конкретно, с примерами и пошаговыми действиями. Задавай уточняющий вопрос, если без него совет будет общим.");
      try {
        const out = await MK.core.complete([{ role: "system", content: sys }, ...history], {
          signal: ctl.signal, userText: history.map((m) => m.content).join(" "),
          onDelta: (t) => { node.querySelector(".bub").innerHTML = md(t); window.scrollTo(0, document.body.scrollHeight); live.content = t; },
        });
        msgs.push({ role: "assistant", content: out });
      } catch (e) {
        if (e.name === "AbortError") { if (live.content) msgs.push({ role: "assistant", content: live.content }); }
        else { node.replaceWith(errorBox(e)); msgs.pop(); ta.value = q; ctl = null; sendBtn.replaceChildren(icon("send", 18)); S.write("chat", msgs.slice(-60)); return; }
      }
      ctl = null;
      sendBtn.replaceChildren(icon("send", 18));
      S.write("chat", msgs.slice(-60));
      draw();
    }
    sendBtn.onclick = send;
    ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !matchMedia("(pointer: coarse)").matches) { e.preventDefault(); send(); } });
    ta.addEventListener("input", () => { ta.style.height = ""; ta.style.height = Math.min(160, ta.scrollHeight) + "px"; });
    draw();
    return [
      h("div", { class: "page-head" }, h("div", null, h("h1", null, "Чат с маркетологом"), h("p", { class: "muted" }, MK.brand.active() ? `Контекст: ${MK.brand.active().name}` : "Без профиля бренда")),
        h("span", { class: "sp" }), msgs.length ? h("button", { class: "btn ghost sm", onclick: () => { if (confirm("Очистить переписку?")) { msgs = []; S.write("chat", []); draw(); } } }, icon("trash", 15), "Очистить") : null),
      notReadyCard(), list,
      h("div", { class: "chat-input" }, h("div", { class: "ta-wrap grow" }, ta, micButton(ta)), sendBtn),
    ];
  };

  // ---------- Контент-план ----------
  views.plan = () => {
    const brandId = MK.brand.active()?.id || null;
    const form = buildForm([
      { id: "period", type: "select", label: "Период", options: ["1 неделя", "2 недели", "1 месяц"], def: "2 недели" },
      { id: "start", type: "text", label: "Начало (ГГГГ-ММ-ДД)", def: MK.analyzer.iso(new Date()) },
      { id: "freq", type: "select", label: "Публикаций в неделю", options: ["3", "5", "7", "10", "14"], def: "5" },
      { id: "platforms", type: "chips", label: "Площадки", options: [...MK.tools.SOCIAL, "WhatsApp-рассылка"], def: ["Instagram", "Telegram"] },
      { id: "focus", type: "textarea", label: "Фокус периода (необязательно)", ph: "Запуск новой услуги, распродажа, набор в группу..." },
    ]);
    const listEl = h("div", { class: "plan-list" });
    const status = h("div");
    const btn = h("button", { class: "btn big" }, icon("calendar", 20), "Составить план");

    const draw = () => {
      const items = S.plan().filter((x) => x.brandId === brandId).sort((a, b) => a.date.localeCompare(b.date));
      listEl.replaceChildren();
      const from = items[0]?.date || MK.analyzer.iso(new Date());
      const to = items[items.length - 1]?.date || MK.analyzer.iso(new Date(Date.now() + 30 * 864e5));
      const hol = MK.analyzer.holidaysBetween(from, to);
      const dates = [...new Set([...items.map((x) => x.date), ...hol.map((x) => x.date)])].sort();
      if (!items.length) {
        listEl.append(h("p", { class: "muted center" }, "Плана пока нет. Настройте параметры и нажмите «Составить план»."));
        if (hol.length) listEl.append(h("div", { class: "card pad" }, h("h4", null, "Праздники в ближайший месяц"), h("ul", { class: "hol" }, hol.map((x) => h("li", null, h("span", { class: "hol-d" }, fmtDate(x.date)), x.name)))));
        return;
      }
      const done = items.filter((x) => x.done).length;
      listEl.append(h("div", { class: "row plan-top" }, h("b", null, `${items.length} публикаций · готово ${done}`), h("span", { class: "sp" }),
        h("button", { class: "btn ghost sm", onclick: () => { if (confirm("Удалить весь план?")) { S.savePlan(S.plan().filter((x) => x.brandId !== brandId)); draw(); } } }, icon("trash", 15), "Очистить")),
        h("div", { class: "meter" }, h("i", { style: { width: (done / items.length) * 100 + "%" } })));
      for (const d of dates) {
        const day = new Date(d + "T00:00");
        const group = h("div", { class: "plan-day" }, h("div", { class: "pd-date" }, h("b", null, day.getDate()), h("small", null, day.toLocaleDateString("ru-RU", { month: "short", weekday: "short" }))));
        const col = h("div", { class: "pd-col" });
        hol.filter((x) => x.date === d).forEach((x) => col.append(h("div", { class: "hol-tag " + x.type }, "🎉 " + x.name)));
        items.filter((x) => x.date === d).forEach((x) => col.append(planItem(x, draw)));
        group.append(col);
        listEl.append(group);
      }
    };
    function planItem(x, redraw) {
      const upd = (patch) => { S.savePlan(S.plan().map((p) => (p.id === x.id ? { ...p, ...patch } : p))); redraw(); };
      const fmtTool = /reels|видео|tiktok|shorts/i.test(x.format) ? "reels" : /карусел/i.test(x.format) ? "carousel" : /сторис/i.test(x.format) ? "stories" : "post";
      return h("div", { class: "card plan-item" + (x.done ? " done" : "") },
        h("div", { class: "row" }, h("span", { class: "badge" }, x.platform), h("span", { class: "badge soft" }, x.format), x.goal ? h("small", { class: "muted" }, x.goal) : null, h("span", { class: "sp" }),
          h("button", { class: "icon-btn" + (x.done ? " on" : ""), title: "Готово", onclick: () => upd({ done: !x.done }) }, icon("check", 18)),
          h("button", { class: "icon-btn", title: "Удалить", onclick: () => { S.savePlan(S.plan().filter((p) => p.id !== x.id)); redraw(); } }, icon("x", 18))),
        h("b", null, x.topic),
        x.hook ? h("p", { class: "muted" }, "«" + x.hook + "»") : null,
        h("a", { class: "btn sm ghost", href: `#tool/${fmtTool}`, onclick: () => {
          const values = { topic: `${x.topic}${x.hook ? `\nХук: ${x.hook}` : ""}`, goal: MK.tools.byId(fmtTool).fields.find((f) => f.id === "goal")?.options.find((o) => x.goal && o.toLowerCase().startsWith(x.goal.toLowerCase().slice(0, 5))) };
          if (fmtTool === "post") values.platform = MK.tools.SOCIAL.includes(x.platform) ? x.platform : "Instagram";
          MK.prefill = { toolId: fmtTool, values };
        } }, icon("edit", 15), "Написать"));
    }

    btn.onclick = async () => {
      const v = form.get();
      if (!v) return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.start) || isNaN(new Date(v.start))) return toast("Дата начала в формате ГГГГ-ММ-ДД", "bad");
      if (!v.platforms.length) return toast("Выберите хотя бы одну площадку", "bad");
      const days = v.period.startsWith("1 нед") ? 7 : v.period.startsWith("2") ? 14 : 30;
      const end = MK.analyzer.iso(new Date(new Date(v.start + "T00:00").getTime() + (days - 1) * 864e5));
      const hol = MK.analyzer.holidaysBetween(v.start, end).map((x) => `${x.date} — ${x.name}`).join("; ");
      const total = Math.round((+v.freq * days) / 7);
      const q = `Составь контент-план с ${v.start} по ${end} (${total} публикаций, примерно ${v.freq} в неделю). Площадки: ${v.platforms.join(", ")}.${v.focus ? ` Фокус: ${v.focus}.` : ""}\nПраздники и инфоповоды в этот период: ${hol || "нет"} — используй уместные.\nЧередуй форматы (Пост, Карусель, Reels, Сторис, Рассылка) и цели (продажа, польза, вовлечение, экспертность, закулисье, отзыв). Темы — конкретные для бренда.\nВерни ТОЛЬКО JSON-массив без пояснений и без markdown: [{"date":"YYYY-MM-DD","platform":"...","format":"...","goal":"...","topic":"конкретная тема","hook":"первая строка поста"}]`;
      btn.disabled = true;
      status.replaceChildren(h("div", { class: "card pad loading" }, h("div", { class: "typing" }, h("i"), h("i"), h("i")), h("span", null, `${C.name} составляет план…`)));
      try {
        const out = await MK.core.complete([{ role: "system", content: MK.brand.systemPrompt() }, { role: "user", content: q }], { userText: q });
        const json = out.slice(out.indexOf("["), out.lastIndexOf("]") + 1);
        const arr = JSON.parse(json);
        if (!Array.isArray(arr) || !arr.length) throw new Error();
        const clean = arr.filter((x) => x && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && x.topic).map((x) => ({
          id: S.uid(), brandId, date: x.date, platform: String(x.platform || "Instagram"), format: String(x.format || "Пост"), goal: String(x.goal || ""), topic: String(x.topic), hook: String(x.hook || ""), done: false,
        }));
        S.savePlan([...S.plan().filter((x) => x.brandId !== brandId || x.date < v.start || x.date > end), ...clean]);
        status.replaceChildren();
        btn.closest("details").open = false;
        toast(`План готов: ${clean.length} публикаций`);
        draw();
      } catch (e) {
        status.replaceChildren(e instanceof MK.core.CoreError ? errorBox(e) : h("div", { class: "err" }, "⚠️ Не удалось разобрать план. Нажмите ещё раз."));
      } finally { btn.disabled = false; }
    };
    draw();
    return [pageHead("Контент-план", "Календарь публикаций с праздниками Казахстана"), notReadyCard(),
      h("details", { class: "card pad", open: !S.plan().some((x) => x.brandId === brandId) }, h("summary", null, h("b", null, "⚙️ Параметры плана")), form.el, btn), status, listEl];
  };

  // ---------- Лаборатория ----------
  views.lab = () => {
    let tab = "text";
    const wrap = h("div");
    const bar = h("div", { class: "seg" });
    const draw = () => {
      bar.replaceChildren(...[["text", "Анализ текста"], ["calc", "Калькуляторы"]].map(([k, l]) => h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; draw(); } }, l)));
      wrap.replaceChildren(tab === "text" ? textLab() : calcLab());
    };
    draw();
    return [pageHead("Лаборатория", "Работает офлайн, без ИИ и без интернета"), bar, wrap];
  };
  function textLab() {
    const sel = h("select", { class: "inp" }, Object.keys(MK.analyzer.LIMITS).map((k) => h("option", { value: k }, k)));
    const ta = h("textarea", { class: "inp", rows: 8, placeholder: "Вставьте текст поста, объявления или письма…", value: S.read("labText", "") });
    const res = h("div");
    const counter = h("small", { class: "muted" });
    const run = () => {
      S.write("labText", ta.value);
      const lim = MK.analyzer.LIMITS[sel.value];
      const n = [...ta.value].length;
      counter.textContent = `${n}${lim?.max ? " / " + lim.max : ""} символов`;
      counter.className = lim?.max && n > lim.max ? "bad-t" : "muted";
      if (!ta.value.trim()) { res.replaceChildren(); return; }
      const a = MK.analyzer.analyze(ta.value, sel.value);
      res.replaceChildren(h("div", { class: "card pad" },
        h("div", { class: "an-top" }, scoreRing(a.score, 80), h("div", null, h("b", null, a.score >= 80 ? "Отличный текст" : a.score >= 55 ? "Неплохо, но можно лучше" : "Текст стоит доработать"), h("small", null, `Оценка для ${sel.value}`))),
        h("div", { class: "metrics" }, [["Символов", a.m.chars], ["Слов", a.m.words], ["Предложений", a.m.sentences], ["Слов в предл.", a.m.avgSent], ["Абзацев", a.m.paras], ["Эмодзи", a.m.emoji], ["Хэштегов", a.m.tags], ["Чтение, мин", a.m.readMin]].map(([k, v]) => h("div", null, h("b", null, v), h("small", null, k)))),
        h("ul", { class: "tips" }, a.tips.map((t) => h("li", { class: t.kind }, t.msg))),
        h("a", { class: "btn sm", href: "#tool/rewrite", onclick: () => { MK.prefill = { toolId: "rewrite", values: { text: ta.value } }; } }, icon("spark", 16), "Улучшить с ИИ")));
    };
    ta.oninput = run; sel.onchange = run;
    setTimeout(run);
    return h("div", null, h("div", { class: "card pad" }, h("div", { class: "field" }, h("label", null, "Площадка"), sel), h("div", { class: "ta-wrap" }, ta), counter), res);
  }
  function calcLab() {
    return h("div", { class: "calc-grid" }, MK.analyzer.CALCS.map((c) => {
      const inputs = c.fields.map(([id, label, def]) => [id, h("input", { class: "inp", type: "number", inputmode: "decimal", placeholder: "0", value: def ?? "" }), label]);
      const out = h("div", { class: "calc-out" });
      const run = () => {
        const v = Object.fromEntries(inputs.map(([id, el]) => [id, Number(el.value) || 0]));
        if (!inputs.every(([id, el, label]) => el.value !== "" || /необяз/.test(label))) { out.replaceChildren(); return; }
        out.replaceChildren(...c.run(v).map(([k, val]) => h("div", { class: "calc-row" }, h("span", null, k), h("b", null, val))));
      };
      inputs.forEach(([, el]) => (el.oninput = run));
      return h("div", { class: "card pad calc" }, h("h4", null, c.title), h("small", { class: "muted" }, c.desc),
        inputs.map(([, el, label]) => h("label", { class: "calc-f" }, h("span", null, label), el)), out);
    }));
  }

  // ---------- Бренды ----------
  views.brand = (sub, id) => {
    if (sub === "new" || sub === "edit") return brandEdit(sub === "edit" ? MK.brand.list().find((b) => b.id === id) : null);
    const active = MK.brand.active();
    const list = MK.brand.list();
    return [pageHead("Мои бренды", "У каждого бренда — свой стиль, аудитория и история"),
      list.map((b) => h("div", { class: "card pad brand-row" + (active?.id === b.id ? " active" : "") },
        avatar(b, 48),
        h("div", { class: "grow" }, h("b", null, b.name), h("small", null, b.niche || "—"), h("div", { class: "meter" }, h("i", { style: { width: MK.brand.completeness(b) + "%" } }))),
        active?.id === b.id ? h("span", { class: "badge" }, "Активный") : h("button", { class: "btn sm", onclick: () => { MK.brand.setActive(b.id); toast(`Активный бренд: ${b.name}`); render(); } }, "Выбрать"),
        h("a", { class: "icon-btn", href: `#brand/edit/${b.id}`, title: "Изменить" }, icon("edit", 18)),
        h("button", { class: "icon-btn", title: "Удалить", onclick: () => { if (confirm(`Удалить бренд «${b.name}»?`)) { MK.brand.remove(b.id); render(); } } }, icon("trash", 18)))),
      h("a", { href: "#brand/new", class: "btn big" }, icon("plus", 20), "Новый бренд")];
  };
  function brandEdit(b) {
    const form = buildForm(MK.brand.FIELDS, b || {});
    const formBox = h("div", null, form.el);
    const about = h("textarea", { class: "inp", rows: 4, placeholder: "Например: «Мы — семейная пекарня в Астане, печём на закваске, доставка через Wolt, хлеб от 900 ₸, клиенты — мамы и офисы рядом…»" });
    const st = h("div");
    const auto = h("button", { class: "btn sm" }, icon("spark", 16), "Заполнить профиль");
    let current = b || {};
    auto.onclick = async () => {
      const text = about.value.trim();
      if (!text) return toast("Опишите бизнес в паре предложений", "bad");
      auto.disabled = true;
      st.replaceChildren(h("div", { class: "loading" }, h("div", { class: "typing" }, h("i"), h("i"), h("i")), h("span", null, "Собираю профиль…")));
      const spec = MK.brand.FIELDS.filter((f) => f.id !== "samples").map((f) => `"${f.id}": ${f.label}${f.options ? ` (одно из: ${f.options.join(" | ")})` : ""}`).join("\n");
      const q = `По описанию бизнеса заполни профиль бренда. Додумай разумно то, что очевидно из ниши (аудитория, боли, УТП), но не выдумывай цены, адреса и контакты — оставь их пустыми, если их нет.\nОписание: """${text}"""\nПоля:\n${spec}\nВерни ТОЛЬКО JSON-объект с этими ключами, значения — строки.`;
      try {
        const out = await MK.core.complete([{ role: "system", content: MK.brand.identity() }, { role: "user", content: q }], { userText: text + q });
        const obj = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
        const cur = collectSoft();
        current = { ...cur, ...Object.fromEntries(Object.entries(obj).filter(([k, v]) => typeof v === "string" && v.trim() && MK.brand.FIELDS.some((f) => f.id === k && (!f.options || f.options.includes(v))))) };
        const nf = buildForm(MK.brand.FIELDS, current);
        Object.assign(form, nf);
        formBox.replaceChildren(nf.el);
        st.replaceChildren(h("p", { class: "ok-t" }, "✓ Готово! Проверьте поля ниже и сохраните."));
      } catch (e) {
        st.replaceChildren(e instanceof MK.core.CoreError ? errorBox(e) : h("div", { class: "err" }, "⚠️ Не получилось разобрать ответ. Попробуйте ещё раз."));
      } finally { auto.disabled = false; }
    };
    // значения формы без проверки обязательных полей
    function collectSoft() {
      const out = {};
      formBox.querySelectorAll(".field").forEach((fld, i) => {
        const f = MK.brand.FIELDS[i];
        const el = fld.querySelector("textarea, select, input");
        if (f && el) out[f.id] = el.value.trim();
      });
      return out;
    }
    const save = h("button", { class: "btn big" }, icon("check", 20), "Сохранить бренд");
    save.onclick = () => {
      const v = form.get();
      if (!v) return;
      const saved = MK.brand.save({ ...(b || {}), ...v });
      if (!b) MK.brand.setActive(saved.id);
      toast("Бренд сохранён");
      location.hash = "#brand";
    };
    return [pageHead(b ? `Бренд: ${b.name}` : "Новый бренд", "Чем подробнее — тем точнее тексты", "#brand"),
      h("div", { class: "card pad ai-fill" }, h("b", null, "✨ Быстрый старт: расскажите о бизнесе своими словами"), h("p", { class: "muted" }, `${C.name} сам заполнит профиль.`), h("div", { class: "ta-wrap" }, about, micButton(about)), auto, st),
      h("div", { class: "card pad" }, formBox, save)];
  }

  // ---------- Профиль (мобильный хаб) ----------
  views.profile = () => {
    const b = MK.brand.active();
    const item = (href, ic, title, sub) => h("a", { href, class: "menu-item" }, h("span", { class: "mi-ico" }, icon(ic, 20)), h("div", null, h("b", null, title), sub ? h("small", null, sub) : null), icon("back", 18, "flip muted"));
    const hist = S.history();
    return [
      h("div", { class: "card pad profile-head" }, avatar(b, 72), h("h2", null, b?.name || "Без бренда"), h("p", { class: "muted" }, b?.niche || "Создайте профиль бренда"),
        h("div", { class: "stats" }, h("div", null, h("b", null, hist.length), h("small", null, "материалов")), h("div", null, h("b", null, hist.filter((x) => x.fav).length), h("small", null, "в избранном")), h("div", null, h("b", null, S.plan().filter((x) => x.brandId === b?.id).length), h("small", null, "в плане")))),
      h("div", { class: "card menu" },
        item("#brand", "brief", "Мои бренды", `${MK.brand.list().length} профиль(ей)`),
        item("#library", "bookmark", "Библиотека", "История, избранное"),
        item("#chat", "chat", "Чат с маркетологом"),
        item("#lab", "chart", "Лаборатория", "Анализ текста и калькуляторы"),
        item("#settings", "sliders", "Настройки", MK.core.isReady() ? "Ядро активно" : "Ядро не активировано")),
      h("p", { class: "muted center small" }, `${C.fullName} · v${C.version}`),
    ];
  };

  // ---------- Настройки ----------
  views.settings = () => {
    const s = MK.core.getSettings();
    const draft = { ...s, keys: { ...s.keys }, versions: { ...s.versions } };
    const themeSeg = h("div", { class: "seg" });
    const drawTheme = () => themeSeg.replaceChildren(...[["auto", "Авто"], ["light", "Светлая"], ["dark", "Тёмная"]].map(([k, l]) =>
      h("button", { class: draft.theme === k ? "on" : "", onclick: () => { draft.theme = k; MK.core.saveSettings({ ...MK.core.getSettings(), theme: k }); applyTheme(); drawTheme(); } }, l)));
    drawTheme();

    const modeSel = h("select", { class: "inp", onchange: () => (draft.mode = +modeSel.value) },
      [[0, "Авто — первый активированный"], ...MK.MODES.map((n) => [n, `Режим ${n}`])].map(([v, l]) => h("option", { value: v, selected: draft.mode === v }, l)));

    const keyRows = MK.MODES.map((n) => {
      const inp = h("input", { class: "inp mono", type: "password", autocomplete: "off", spellcheck: "false", placeholder: "Ключ активации", value: draft.keys[n], oninput: () => (draft.keys[n] = inp.value.trim()) });
      const eye = h("button", { class: "icon-btn", type: "button", title: "Показать", onclick: () => { inp.type = inp.type === "password" ? "text" : "password"; } }, icon("eye", 18));
      const st = h("small", { class: "muted key-st" }, draft.keys[n] ? "Ключ введён" : "Не активирован");
      const test = h("button", { class: "btn ghost sm", type: "button" }, "Проверить");
      test.onclick = async () => {
        test.disabled = true; st.textContent = "Проверяю…"; st.className = "muted key-st";
        try { await MK.core.test(n, { keys: draft.keys, versions: draft.versions, server: "" }); st.textContent = "✓ Работает"; st.className = "ok-t key-st"; }
        catch (e) { st.textContent = e.message; st.className = "bad-t key-st"; }
        finally { test.disabled = false; }
      };
      return h("div", { class: "key-row" }, h("div", { class: "row" }, h("b", null, `Режим ${n}`), h("span", { class: "sp" }), st), h("div", { class: "row gap" }, inp, eye, test));
    });
    const remember = h("input", { type: "checkbox", checked: draft.remember, onchange: () => (draft.remember = remember.checked) });
    const server = h("input", { class: "inp mono", placeholder: "https://…/v1", value: draft.server, oninput: () => (draft.server = server.value.trim()) });
    const versions = MK.MODES.map((n) => h("label", { class: "calc-f" }, h("span", null, `Версия ядра, режим ${n}`),
      h("input", { class: "inp mono", placeholder: "по умолчанию", value: draft.versions[n], oninput: (e) => (draft.versions[n] = e.target.value.trim()) })));

    const save = h("button", { class: "btn big" }, icon("check", 20), "Сохранить");
    save.onclick = () => {
      if (draft.server && !/^https:\/\//.test(draft.server) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(draft.server)) return toast("Адрес сервера должен начинаться с https://", "bad");
      MK.core.saveSettings({ ...draft, theme: MK.core.getSettings().theme });
      toast("Настройки сохранены");
      render();
    };

    const fileIn = h("input", { type: "file", accept: "application/json", hidden: true });
    fileIn.onchange = async () => {
      try { S.importAll(JSON.parse(await fileIn.files[0].text())); toast("Данные восстановлены"); render(); }
      catch (e) { toast(e.message || "Файл не подошёл", "bad"); }
    };

    return [pageHead("Настройки"),
      h("div", { class: "card pad" }, h("h3", null, "Оформление"), themeSeg),
      h("div", { class: "card pad" }, h("h3", null, `Ядро ${C.name}`),
        MK.core.usesServer() ? h("p", { class: "ok-t" }, "✓ Ядро подключено через сервер — ключи не нужны.") : null,
        h("div", { class: "field" }, h("label", null, "Основной режим"), modeSel),
        h("p", { class: "muted small" }, "Если основной режим недоступен, запрос автоматически уйдёт на следующий активированный."),
        keyRows,
        h("label", { class: "check" }, remember, h("span", null, "Запомнить ключи на этом устройстве"), h("small", { class: "muted" }, " (иначе — до закрытия вкладки)")),
        h("details", { class: "dev" }, h("summary", null, "Для разработчика"),
          h("div", { class: "field" }, h("label", null, "Адрес сервера ядра"), server),
          versions),
        save),
      h("div", { class: "card pad" }, h("h3", null, "Данные"), h("p", { class: "muted small" }, "Всё хранится только в этом браузере. Сделайте копию, чтобы перенести на другое устройство."),
        h("div", { class: "row gap wrap" },
          h("button", { class: "btn ghost sm", onclick: () => MK.ui.download(`${C.name.toLowerCase()}-backup-${MK.analyzer.iso(new Date())}.json`, JSON.stringify(S.exportAll(), null, 1)) }, icon("download", 16), "Скачать копию"),
          h("button", { class: "btn ghost sm", onclick: () => fileIn.click() }, icon("refresh", 16), "Восстановить"), fileIn,
          h("button", { class: "btn ghost sm danger", onclick: () => { if (confirm("Удалить все данные: бренды, историю, план и ключи?")) { S.clearAll(); toast("Данные удалены"); render(); } } }, icon("trash", 16), "Удалить всё"))),
      h("p", { class: "muted center small" }, `${C.fullName} v${C.version} — ${C.tagline}`)];
  };

  // ---------- Роутер ----------
  function render() {
    const route = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
    const [name, ...args] = route.split("/");
    const fn = views[name] || views[""];
    renderChrome(views[name] ? route : "");
    let content;
    try { content = fn(...args); }
    catch (e) { console.error(e); content = [h("div", { class: "err" }, "⚠️ Ошибка экрана. Обновите страницу.")]; }
    view.replaceChildren(...[content].flat(Infinity).filter(Boolean));
    document.body.dataset.route = name || "home";
    document.title = `${C.fullName} — ${C.tagline}`;
  }
  MK.render = render;

  function start() {
    applyTheme();
    matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);
    const app = document.getElementById("app");
    app.replaceChildren(side, h("main", { class: "main" }, topbar, view), right, tabbar);
    let lastRoute = null;
    window.addEventListener("hashchange", () => { render(); if (location.hash !== lastRoute) window.scrollTo(0, 0); lastRoute = location.hash; });
    render();
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  start();
})();
