const MENU_OPTIONS = [
  "蒸菜",
  "茶餐厅",
  "砂锅粥",
  "乌冬面",
  "水饺",
  "螺蛳粉",
  "想面",
  "遇见小面",
  "鸡公煲",
  "麻辣烫"
];

const OPTION_ILLUSTRATION_META = {
  蒸菜: { emoji: "🥗", c1: "#86efac", c2: "#22c55e" },
  茶餐厅: { emoji: "🍱", c1: "#fdba74", c2: "#f97316" },
  砂锅粥: { emoji: "🥣", c1: "#a5b4fc", c2: "#6366f1" },
  乌冬面: { emoji: "🍜", c1: "#f9a8d4", c2: "#ec4899" },
  水饺: { emoji: "🥟", c1: "#93c5fd", c2: "#3b82f6" },
  螺蛳粉: { emoji: "🍲", c1: "#fcd34d", c2: "#f59e0b" },
  想面: { emoji: "🍝", c1: "#c4b5fd", c2: "#8b5cf6" },
  遇见小面: { emoji: "🍜", c1: "#67e8f9", c2: "#0891b2" },
  鸡公煲: { emoji: "🍗", c1: "#fca5a5", c2: "#ef4444" },
  麻辣烫: { emoji: "🌶️", c1: "#fda4af", c2: "#e11d48" }
};

const OPTION_PHOTO_QUERY = {
  蒸菜: "steamed chinese food",
  茶餐厅: "hong kong cafe food",
  砂锅粥: "congee clay pot",
  乌冬面: "udon noodles",
  水饺: "dumplings chinese",
  螺蛳粉: "rice noodles soup",
  想面: "chinese noodles",
  遇见小面: "spicy chinese noodles",
  鸡公煲: "chicken hot pot chinese",
  麻辣烫: "malatang"
};

const OPTION_LOCAL_PHOTO = {
  蒸菜: "./images/蒸菜.png",
  茶餐厅: "./images/茶餐厅.png",
  砂锅粥: "./images/砂锅粥.png",
  乌冬面: "./images/乌冬面.png",
  水饺: "./images/水饺.png",
  螺蛳粉: "./images/螺蛳粉.png",
  想面: "./images/想面.png",
  遇见小面: "./images/遇见小面.png",
  鸡公煲: "./images/鸡公煲.png",
  麻辣烫: "./images/麻辣烫.png"
};

const STORAGE_KEY_HISTORY = "lunch_history_v1";
const STORAGE_KEY_LAST_DATE = "last_pick_date_v1";
const STORAGE_KEY_DAILY_CACHE = "daily_pick_cache_v1";
const HISTORY_LIMIT = 20;
const RECENT_EXCLUDE_COUNT = 3;

const state = {
  history: [],
  dailyCache: {},
  storageAvailable: isStorageAvailable()
};

const resultEl = document.getElementById("result");
const dishImageEl = document.getElementById("dishImage");
const todayLabelEl = document.getElementById("todayLabel");
const historyListEl = document.getElementById("historyList");
const btnDaily = document.getElementById("btnDaily");
const btnRandom = document.getElementById("btnRandom");

init();

function init() {
  const today = getLocalDateString(new Date());
  todayLabelEl.textContent = `今天：${today}`;

  state.history = loadHistory();
  state.dailyCache = loadDailyCache();
  renderHistory();

  if (MENU_OPTIONS.length === 0) {
    resultEl.textContent = "暂无可选项";
    btnDaily.disabled = true;
    btnRandom.disabled = true;
    return;
  }

  showDailyPick();
  btnDaily.addEventListener("click", showDailyPick);
  btnRandom.addEventListener("click", () => {
    const picked = pickRandomExcludingRecent(RECENT_EXCLUDE_COUNT);
    updateResult(picked);
    pushHistory(picked);
  });
}

function showDailyPick() {
  const today = getLocalDateString(new Date());
  const picked = getDailyPick(today);
  updateResult(picked);
  pushHistory(picked, true);
}

function updateResult(name) {
  resultEl.textContent = name || "暂无可选项";
  updateDishImage(name);
}

function loadHistory() {
  if (!state.storageAvailable) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryItem).slice(0, HISTORY_LIMIT);
  } catch (error) {
    return [];
  }
}

function saveHistory(list) {
  if (!state.storageAvailable) return;
  try {
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(list.slice(0, HISTORY_LIMIT)));
  } catch (error) {
    // ignore storage errors and keep app usable
  }
}

function getDailyPick(dateStr) {
  if (MENU_OPTIONS.length === 0) return "";
  const cached = state.dailyCache[dateStr];
  if (typeof cached === "string" && MENU_OPTIONS.includes(cached)) {
    return cached;
  }

  const dateObj = parseLocalDate(dateStr);
  let pool = [...MENU_OPTIONS];
  if (isWeekday(dateObj)) {
    const usedThisWorkweek = getWorkweekUsedNames(dateObj);
    pool = MENU_OPTIONS.filter((name) => !usedThisWorkweek.has(name));
    if (pool.length === 0) {
      pool = [...MENU_OPTIONS];
    }
  }

  const hash = hashString(`${dateStr}|${pool.join(",")}`);
  const index = Math.abs(hash) % pool.length;
  const picked = pool[index];
  state.dailyCache[dateStr] = picked;
  saveDailyCache(state.dailyCache);
  return picked;
}

function pickRandomExcludingRecent(recentCount) {
  if (MENU_OPTIONS.length === 0) return "";
  if (MENU_OPTIONS.length === 1) return MENU_OPTIONS[0];

  const today = new Date();
  const recentNames = new Set(state.history.slice(0, recentCount).map((item) => item.name));
  let pool = [];

  if (isWeekday(today)) {
    const usedThisWorkweek = getWorkweekUsedNames(today);
    pool = MENU_OPTIONS.filter((name) => !usedThisWorkweek.has(name) && !recentNames.has(name));
    if (pool.length === 0) {
      pool = MENU_OPTIONS.filter((name) => !usedThisWorkweek.has(name));
    }
    if (pool.length === 0) {
      pool = MENU_OPTIONS.filter((name) => !recentNames.has(name));
    }
  } else {
    pool = MENU_OPTIONS.filter((name) => !recentNames.has(name));
  }

  if (pool.length === 0) {
    pool = [...MENU_OPTIONS];
  }

  const index = Math.floor(Math.random() * pool.length);
  return pool[index];
}

function pushHistory(name, fromDaily = false) {
  if (!name) return;

  const date = getLocalDateString(new Date());
  if (fromDaily) {
    const already = state.history.find((item) => item.date === date && item.name === name);
    if (already) return;
  }

  const item = { name, ts: Date.now(), date };
  state.history = [item, ...state.history].slice(0, HISTORY_LIMIT);
  saveHistory(state.history);
  renderHistory();

  if (fromDaily && state.storageAvailable) {
    try {
      localStorage.setItem(STORAGE_KEY_LAST_DATE, date);
    } catch (error) {
      // ignore
    }
  }
}

function renderHistory() {
  historyListEl.innerHTML = "";
  const latest = state.history.slice(0, 5);

  if (latest.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "还没有记录，先抽一个吧。";
    historyListEl.appendChild(li);
    return;
  }

  latest.forEach((item) => {
    const li = document.createElement("li");
    const t = new Date(item.ts);
    const time = Number.isNaN(t.getTime())
      ? item.date
      : `${item.date} ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
    li.textContent = `${time} - ${item.name}`;
    historyListEl.appendChild(li);
  });
}

function updateDishImage(name) {
  if (!dishImageEl) return;
  if (!name) {
    dishImageEl.removeAttribute("src");
    dishImageEl.alt = "暂无推荐菜品配图";
    return;
  }

  const photoUrl = getDishPhotoUrl(name);
  dishImageEl.onerror = () => {
    dishImageEl.onerror = null;
    dishImageEl.src = createDishImage(name);
  };
  dishImageEl.src = photoUrl;
  dishImageEl.alt = `${name} 配图`;
}

function getDishPhotoUrl(name) {
  if (OPTION_LOCAL_PHOTO[name]) {
    return OPTION_LOCAL_PHOTO[name];
  }
  const keyword = OPTION_PHOTO_QUERY[name] || `${name} food`;
  const seed = Math.abs(hashString(name));
  return `https://source.unsplash.com/960x540/?${encodeURIComponent(keyword)}&sig=${seed}`;
}

function createDishImage(name) {
  const meta = OPTION_ILLUSTRATION_META[name] || {
    emoji: "🍽️",
    c1: "#60a5fa",
    c2: "#0ea5e9"
  };
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${meta.c1}"/>
          <stop offset="100%" stop-color="${meta.c2}"/>
        </linearGradient>
      </defs>
      <rect width="960" height="540" rx="36" fill="url(#g)"/>
      <circle cx="160" cy="130" r="110" fill="rgba(255,255,255,0.18)"/>
      <circle cx="820" cy="430" r="150" fill="rgba(255,255,255,0.14)"/>
      <text x="90" y="330" font-size="220">${meta.emoji}</text>
      <text x="90" y="470" fill="#ffffff" font-size="78" font-weight="700"
        font-family="'PingFang SC','Noto Sans SC','Microsoft YaHei',sans-serif">${escapeXml(name)}</text>
    </svg>
  `;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeXml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function getLocalDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDate(dateStr) {
  return new Date(`${dateStr}T00:00:00`);
}

function isWeekday(date) {
  const day = date.getDay();
  return day >= 1 && day <= 5;
}

function getMondayDateString(date) {
  const base = new Date(date);
  const day = base.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  base.setDate(base.getDate() + diff);
  return getLocalDateString(base);
}

function getFridayDateString(date) {
  const monday = parseLocalDate(getMondayDateString(date));
  monday.setDate(monday.getDate() + 4);
  return getLocalDateString(monday);
}

function getWorkweekUsedNames(date) {
  const monday = getMondayDateString(date);
  const friday = getFridayDateString(date);
  const used = new Set();

  state.history.forEach((item) => {
    if (item.date >= monday && item.date <= friday) {
      used.add(item.name);
    }
  });
  return used;
}

function loadDailyCache() {
  if (!state.storageAvailable) return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DAILY_CACHE);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed;
  } catch (error) {
    return {};
  }
}

function saveDailyCache(cache) {
  if (!state.storageAvailable) return;
  try {
    localStorage.setItem(STORAGE_KEY_DAILY_CACHE, JSON.stringify(pruneDailyCache(cache)));
  } catch (error) {
    // ignore
  }
}

function pruneDailyCache(cache) {
  const keys = Object.keys(cache).sort().reverse().slice(0, 60);
  const next = {};
  keys.forEach((key) => {
    next[key] = cache[key];
  });
  return next;
}

function hashString(input) {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

function isStorageAvailable() {
  try {
    const testKey = "__lunch_picker_test__";
    localStorage.setItem(testKey, "1");
    localStorage.removeItem(testKey);
    return true;
  } catch (error) {
    return false;
  }
}

function isValidHistoryItem(item) {
  return (
    item &&
    typeof item === "object" &&
    typeof item.name === "string" &&
    typeof item.ts === "number" &&
    typeof item.date === "string"
  );
}
