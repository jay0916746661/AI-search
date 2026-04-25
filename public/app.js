const state = {
  sources: [],
  accessUrls: [],
  customSources: [],
  selectedSourceIds: new Set(),
  keywords: ["gemini cli", "claude code", "setup", "config", "example"],
  items: [],
  generatedAt: "",
  activeItemId: null,
  translations: {},
  listTranslated: false
};

const RECOMMENDATIONS = [
  {
    name: "Activepieces",
    url: "https://github.com/activepieces/activepieces",
    tier: "最適合先開始",
    fit: "快速把排程、通知、資料整合做起來",
    stack: "TypeScript / Docker",
    note: "你現在最需要的是少卡住、快落地，這個最容易真的開始用。"
  },
  {
    name: "Vikunja",
    url: "https://github.com/go-vikunja/vikunja",
    tier: "第二個適合",
    fit: "把任務、日程和 daily control center 接住",
    stack: "Go / Vue / Docker",
    note: "適合當你的主控台，跟自動化工具搭配很順。"
  },
  {
    name: "wger",
    url: "https://github.com/wger-project/wger",
    tier: "生活補位",
    fit: "追蹤訓練、體重、營養與健康節奏",
    stack: "Python / Django / Docker",
    note: "把生活狀態也收進系統裡，但優先度低於前兩個。"
  },
  {
    name: "n8n",
    url: "https://github.com/n8n-io/n8n",
    tier: "進階自動化",
    fit: "強大工作流、自定 code 節點、生態完整",
    stack: "TypeScript / Node.js / Docker",
    note: "很強，但比 Activepieces 重，容易先研究太久。"
  },
  {
    name: "OpenClaw",
    url: "https://github.com/openclaw/openclaw",
    tier: "真正代理核心",
    fit: "偏個人 AI agent 與多通訊平台整合",
    stack: "多模組 / Agent runtime",
    note: "更接近你想像中的代理人，但上手門檻更高。"
  },
  {
    name: "Cal.diy",
    url: "https://github.com/calcom/cal.diy",
    tier: "排程預約",
    fit: "做可自架的預約與時段安排",
    stack: "TypeScript / Next.js",
    note: "當你開始需要正式安排時間和對外排程時很有用。"
  },
  {
    name: "AppFlowy",
    url: "https://github.com/AppFlowy-IO/AppFlowy",
    tier: "知識庫與任務",
    fit: "AI 筆記、知識整理與任務放在一起",
    stack: "Flutter / Rust",
    note: "像 Notion 替代，但不是你現在最急的第一步。"
  },
  {
    name: "MuseScore + Sonic Pi",
    url: "https://github.com/musescore/MuseScore",
    tier: "音樂成長",
    fit: "樂譜管理、練習與程式化音樂創作",
    stack: "C++ / Ruby",
    note: "只有當你想把音樂也整合進日常系統時再優先。"
  }
];

const LEARNING_PLAN = [
  {
    day: "Day 1",
    tool: "Activepieces",
    title: "裝起來並跑第一個 flow",
    outcome: "能成功登入或啟動本機環境，建立一個最簡單的 manual trigger。",
    minimum: "只要看到 flow 可以被建立並手動執行就算完成。"
  },
  {
    day: "Day 2",
    tool: "Activepieces",
    title: "做一個每日提醒",
    outcome: "建立每天固定時間提醒你的流程。",
    minimum: "先做到排程觸發，不一定要通知很漂亮。"
  },
  {
    day: "Day 3",
    tool: "Activepieces",
    title: "串一個你真的會用的通知出口",
    outcome: "接 Telegram、Email 或 Discord 任一個，讓提醒真的送到你面前。",
    minimum: "測試訊息送成功一次。"
  },
  {
    day: "Day 4",
    tool: "Vikunja",
    title: "建立你的主控任務板",
    outcome: "做出 3 個清單：今天、這週、之後。",
    minimum: "至少把你腦中的雜事倒進去 10 筆。"
  },
  {
    day: "Day 5",
    tool: "Vikunja",
    title: "把每天會做的事做成固定模板",
    outcome: "建立重複任務或固定流程。",
    minimum: "先做 3 個每天或每週重複任務。"
  },
  {
    day: "Day 6",
    tool: "Activepieces + Vikunja",
    title: "把提醒接到任務",
    outcome: "讓 Activepieces 在特定時間建立任務或提醒你清任務。",
    minimum: "做到任一方向就好：建立任務或提醒任務。"
  },
  {
    day: "Day 7",
    tool: "回顧日",
    title: "整理第一週卡點",
    outcome: "寫下 3 個最卡的地方和 3 個最有幫助的地方。",
    minimum: "至少留一份短筆記，不要只靠記憶。"
  },
  {
    day: "Day 8",
    tool: "wger",
    title: "建立健康追蹤基礎",
    outcome: "開始記錄體重、運動或飲食其中一項。",
    minimum: "先固定只追一個數字。"
  },
  {
    day: "Day 9",
    tool: "wger",
    title: "做一個可持續的最小記錄流程",
    outcome: "定義你每天花 2 分鐘就能完成的健康記錄步驟。",
    minimum: "不要追太多，只選最容易維持的一件。"
  },
  {
    day: "Day 10",
    tool: "Activepieces + wger",
    title: "做健康提醒",
    outcome: "讓系統提醒你運動、喝水或記錄體重。",
    minimum: "一個固定時段提醒就夠。"
  },
  {
    day: "Day 11",
    tool: "GitHub 工具台",
    title: "收藏 5 個你真的想試的 repo",
    outcome: "從目前面板挑 5 個專案，分成立刻試、之後試。",
    minimum: "至少挑出 2 個，不要無限收藏。"
  },
  {
    day: "Day 12",
    tool: "Claude Code / Gemini",
    title: "照官方文件跑一個 quickstart",
    outcome: "至少成功打一個 API request 或一個 CLI 指令。",
    minimum: "畫面上出現正確回應就算。"
  },
  {
    day: "Day 13",
    tool: "整合日",
    title: "把三個系統串成一條生活鏈",
    outcome: "做到提醒 -> 任務 -> 記錄 的簡單串接。",
    minimum: "先用人工半自動也可以，不必一步到位。"
  },
  {
    day: "Day 14",
    tool: "回顧與定版",
    title: "決定你接下來只長期保留哪 3 個流程",
    outcome: "留下最有感的 3 個流程，刪掉多餘想法。",
    minimum: "只保留你會真的持續做的。"
  }
];

const els = {
  sourceList: document.querySelector("#source-list"),
  sourceCount: document.querySelector("#source-count"),
  shareList: document.querySelector("#share-list"),
  keywordList: document.querySelector("#keyword-list"),
  keywordForm: document.querySelector("#keyword-form"),
  keywordInput: document.querySelector("#keyword-input"),
  resetKeywords: document.querySelector("#reset-keywords"),
  customSourceForm: document.querySelector("#custom-source-form"),
  customName: document.querySelector("#custom-name"),
  customUrl: document.querySelector("#custom-url"),
  crawlButton: document.querySelector("#crawl-button"),
  statusBadge: document.querySelector("#status-badge"),
  statsGrid: document.querySelector("#stats-grid"),
  results: document.querySelector("#results"),
  detail: document.querySelector("#detail"),
  resultMeta: document.querySelector("#result-meta"),
  translateAllButton: document.querySelector("#translate-all-button"),
  perSourceLimit: document.querySelector("#per-source-limit"),
  perSourceValue: document.querySelector("#per-source-value"),
  recommendGrid: document.querySelector("#recommend-grid"),
  planGrid: document.querySelector("#plan-grid")
};

boot();

async function boot() {
  bindEvents();
  renderRecommendations();
  renderLearningPlan();
  await loadMeta();
  await loadSources();
  await crawl();
}

function bindEvents() {
  els.keywordForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = els.keywordInput.value.trim().toLowerCase();
    if (!value || state.keywords.includes(value)) {
      return;
    }
    state.keywords.push(value);
    els.keywordInput.value = "";
    renderKeywords();
  });

  els.resetKeywords.addEventListener("click", () => {
    state.keywords = ["gemini cli", "claude code", "setup", "config", "example"];
    renderKeywords();
  });

  els.customSourceForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = els.customName.value.trim();
    const url = els.customUrl.value.trim();
    if (!url) {
      return;
    }

    const source = {
      id: `custom-${Date.now()}`,
      name: name || url,
      url,
      type: inferType(url),
      kind: "custom",
      description: "你自訂的 GitHub repo / 教學 / 文件來源"
    };

    state.customSources.push(source);
    state.selectedSourceIds.add(source.id);
    els.customName.value = "";
    els.customUrl.value = "";
    renderSources();
  });

  els.crawlButton.addEventListener("click", crawl);
  els.translateAllButton.addEventListener("click", toggleTranslateAll);
  els.perSourceLimit.addEventListener("input", () => {
    els.perSourceValue.textContent = els.perSourceLimit.value;
  });
}

async function loadMeta() {
  const response = await fetch("/api/meta");
  const data = await response.json();
  state.accessUrls = data.accessUrls || [];
  renderAccessUrls();
}

async function loadSources() {
  setStatus("載入來源中");
  const response = await fetch("/api/sources");
  const data = await response.json();
  state.sources = data.sources || [];
  state.selectedSourceIds = new Set(state.sources.map((item) => item.id));
  renderSources();
  renderKeywords();
}

function renderSources() {
  const sources = [...state.sources, ...state.customSources];
  els.sourceCount.textContent = `${countSelectedSources()} 個已選`;
  els.sourceList.innerHTML = sources
    .map(
      (source) => `
        <label class="source-card">
          <input
            type="checkbox"
            data-source-id="${escapeHtml(source.id)}"
            ${state.selectedSourceIds.has(source.id) ? "checked" : ""}
          />
          <div>
            <h3>${escapeHtml(source.name)}</h3>
            <p class="muted">${escapeHtml(source.description || "")}</p>
          </div>
        </label>
      `
    )
    .join("");

  els.sourceList.querySelectorAll("input[type='checkbox']").forEach((input) => {
    input.addEventListener("change", () => {
      const id = input.dataset.sourceId;
      if (input.checked) {
        state.selectedSourceIds.add(id);
      } else {
        state.selectedSourceIds.delete(id);
      }
      els.sourceCount.textContent = `${countSelectedSources()} 個已選`;
    });
  });
}

function renderKeywords() {
  els.keywordList.innerHTML = state.keywords
    .map(
      (keyword) => `
        <span class="chip">
          ${escapeHtml(keyword)}
          <button type="button" data-remove-keyword="${escapeHtml(keyword)}">x</button>
        </span>
      `
    )
    .join("");

  els.keywordList.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      state.keywords = state.keywords.filter((item) => item !== button.dataset.removeKeyword);
      renderKeywords();
    });
  });
}

async function crawl() {
  const selectedSources = [...state.sources, ...state.customSources].filter((source) =>
    state.selectedSourceIds.has(source.id)
  );

  setStatus("爬取中");
  els.crawlButton.disabled = true;

  try {
    const response = await fetch("/api/crawl", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        sources: selectedSources,
        keywords: state.keywords,
        perSourceLimit: Number(els.perSourceLimit.value)
      })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "爬取失敗");
    }

    state.items = data.items || [];
    state.generatedAt = data.generatedAt || "";
    state.activeItemId = state.items[0]?.id || null;
    state.translations = {};
    state.listTranslated = false;
    renderStats(data.stats || {});
    renderResults(state.generatedAt);
    renderDetail();
    renderTranslateAllButton();
    const warningCount = Array.isArray(data.warnings) ? data.warnings.length : 0;
    setStatus(warningCount ? `已更新 ${state.items.length} 篇，略過 ${warningCount} 個來源` : `已更新 ${state.items.length} 篇`);
  } catch (error) {
    setStatus("抓取失敗");
    els.results.innerHTML = `<div class="detail empty">${escapeHtml(error.message)}</div>`;
  } finally {
    els.crawlButton.disabled = false;
  }
}

function renderAccessUrls() {
  if (!state.accessUrls.length) {
    els.shareList.innerHTML = `<p class="muted">暫時抓不到可分享網址。</p>`;
    return;
  }

  els.shareList.innerHTML = state.accessUrls
    .map(
      (item) => `
        <div class="share-item">
          <span class="tiny">${escapeHtml(item.label)}</span>
          <a href="${escapeAttribute(item.url)}" target="_blank" rel="noreferrer">${escapeHtml(item.url)}</a>
        </div>
      `
    )
    .join("");
}

function renderRecommendations() {
  els.recommendGrid.innerHTML = RECOMMENDATIONS
    .map(
      (item, index) => `
        <article class="recommend-card ${index < 3 ? "priority" : ""}">
          <div class="meta-row">
            <span class="tiny">${escapeHtml(item.tier)}</span>
            <span class="tiny">Top ${index + 1}</span>
          </div>
          <h3>${escapeHtml(item.name)}</h3>
          <p>${escapeHtml(item.fit)}</p>
          <p class="recommend-note">${escapeHtml(item.note)}</p>
          <div class="tag-row">
            <span class="tag">${escapeHtml(item.stack)}</span>
          </div>
          <a class="recommend-link" href="${escapeAttribute(item.url)}" target="_blank" rel="noreferrer">打開 GitHub</a>
        </article>
      `
    )
    .join("");
}

function renderLearningPlan() {
  els.planGrid.innerHTML = LEARNING_PLAN
    .map(
      (item, index) => `
        <article class="plan-card ${index < 3 ? "priority" : ""}">
          <div class="meta-row">
            <span class="tiny">${escapeHtml(item.day)}</span>
            <span class="tiny">${escapeHtml(item.tool)}</span>
          </div>
          <h3>${escapeHtml(item.title)}</h3>
          <p><strong>完成目標：</strong>${escapeHtml(item.outcome)}</p>
          <p class="plan-minimum"><strong>最低完成線：</strong>${escapeHtml(item.minimum)}</p>
        </article>
      `
    )
    .join("");
}

function renderStats(stats) {
  const topSources = (stats.topSources || []).map((item) => `${item.name} ${item.count}`).join(" / ") || "尚無資料";
  const topTags = (stats.topTags || []).map((item) => item.name).join(" / ") || "尚無標籤";

  els.statsGrid.innerHTML = `
    <article class="stats-card">
      <span class="tiny">Total Articles</span>
      <strong>${stats.total || 0}</strong>
      <p>這次抓到的可讀內容數量。</p>
    </article>
    <article class="stats-card">
      <span class="tiny">Average Score</span>
      <strong>${stats.averageScore || 0}</strong>
      <p>依照研究性、關鍵字吻合度與知識密度估算。</p>
    </article>
    <article class="stats-card">
      <span class="tiny">Current Signal</span>
      <strong>${escapeHtml(topTags)}</strong>
      <p>${escapeHtml(topSources)}</p>
    </article>
  `;
}

function renderResults(generatedAt) {
  els.resultMeta.textContent = generatedAt ? new Date(generatedAt).toLocaleString("zh-TW") : "";
  renderTranslateAllButton();

  if (state.items.length === 0) {
    els.results.innerHTML = `<div class="detail empty">這次沒有抓到符合條件的內容，可以換幾個來源或關鍵字試試。</div>`;
    return;
  }

  els.results.innerHTML = state.items
    .map(
      (item) => `
        <article class="result-card ${item.id === state.activeItemId ? "active" : ""}" data-item-id="${escapeHtml(item.id)}">
          <div class="meta-row">
            <span>${escapeHtml(item.source)}</span>
            <span>${escapeHtml(formatDate(item.date))}</span>
          </div>
          <h3>${escapeHtml(state.translations[item.id]?.title || item.title)}</h3>
          <p>${escapeHtml(state.translations[item.id]?.summary || item.summary || "暫時抓不到摘要。")}</p>
          <div class="tag-row">
            ${(item.tags || []).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
          </div>
          <div class="score-row">
            <span class="tiny">知識分數</span>
            <span class="score">${item.score}</span>
          </div>
        </article>
      `
    )
    .join("");

  els.results.querySelectorAll(".result-card").forEach((card) => {
    card.addEventListener("click", () => {
      state.activeItemId = card.dataset.itemId;
      renderResults(generatedAt);
      renderDetail();
    });
  });
}

function renderDetail() {
  const item = state.items.find((entry) => entry.id === state.activeItemId);
  if (!item) {
    els.detail.className = "detail empty";
    els.detail.textContent = "選一篇內容後，這裡會顯示來源、摘要、分數與可直接閱讀的原文連結。";
    return;
  }

  const translated = state.translations[item.id];
  const title = translated?.title || item.title;
  const summary = translated?.summary || item.summary || "暫時抓不到摘要。";

  els.detail.className = "detail";
  els.detail.innerHTML = `
    <p class="tiny">${escapeHtml(item.source)} / ${escapeHtml(formatDate(item.date))}</p>
    <div class="detail-actions">
      <h3>${escapeHtml(title)}</h3>
      <button type="button" class="translate-button" id="translate-button">
        ${translated ? "顯示原文" : "翻成中文"}
      </button>
    </div>
    <div class="tag-row">
      ${(item.tags || []).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
    </div>
    <p>${escapeHtml(summary)}</p>
    <p>知識分數：<strong class="score">${item.score}</strong></p>
    <p><a href="${escapeAttribute(item.url)}" target="_blank" rel="noreferrer">打開原文</a></p>
  `;

  const translateButton = document.querySelector("#translate-button");
  translateButton.addEventListener("click", () => toggleTranslation(item));
}

function setStatus(text) {
  els.statusBadge.textContent = text;
}

function countSelectedSources() {
  return [...state.selectedSourceIds].length;
}

function inferType(url) {
  if (/youtube\.com|youtu\.be/i.test(url)) {
    return "youtube";
  }
  return /rss|atom|xml|arxiv/i.test(url) ? "atom" : "html";
}

function formatDate(value) {
  const time = Date.parse(value || "");
  return Number.isNaN(time) ? "日期未知" : new Date(time).toLocaleDateString("zh-TW");
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}

async function toggleTranslation(item) {
  if (state.translations[item.id]) {
    delete state.translations[item.id];
    renderDetail();
    return;
  }

  const button = document.querySelector("#translate-button");
  if (button) {
    button.disabled = true;
    button.textContent = "翻譯中";
  }

  try {
    const [translatedTitle, translatedSummary] = await Promise.all([
      requestTranslation(item.title),
      requestTranslation(item.summary || "")
    ]);

    state.translations[item.id] = {
      title: translatedTitle || item.title,
      summary: translatedSummary || item.summary
    };
    renderDetail();
  } catch (error) {
    if (button) {
      button.disabled = false;
      button.textContent = "翻譯失敗";
    }
  }
}

async function requestTranslation(text) {
  if (!text) {
    return "";
  }

  const response = await fetch("/api/translate", {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify({
      text,
      target: "zh-TW"
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "翻譯失敗");
  }

  return data.translatedText || "";
}

function renderTranslateAllButton() {
  const hasItems = state.items.length > 0;
  els.translateAllButton.disabled = !hasItems;
  els.translateAllButton.textContent = state.listTranslated ? "恢復原文" : "整批翻中文";
}

async function toggleTranslateAll() {
  if (!state.items.length) {
    return;
  }

  if (state.listTranslated) {
    state.translations = {};
    state.listTranslated = false;
    renderResults(state.generatedAt);
    renderDetail();
    return;
  }

  els.translateAllButton.disabled = true;
  els.translateAllButton.textContent = "整批翻譯中";

  try {
    const response = await fetch("/api/translate-batch", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        target: "zh-TW",
        items: state.items.map((item) => ({
          id: item.id,
          title: item.title,
          summary: item.summary
        }))
      })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "整批翻譯失敗");
    }

    state.translations = Object.fromEntries(
      (data.translations || []).map((item) => [
        item.id,
        {
          title: item.title,
          summary: item.summary
        }
      ])
    );
    state.listTranslated = true;
    renderResults(state.generatedAt);
    renderDetail();
  } catch (_error) {
    els.translateAllButton.textContent = "翻譯失敗";
  } finally {
    renderTranslateAllButton();
  }
}
