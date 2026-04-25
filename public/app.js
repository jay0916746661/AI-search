const state = {
  sources: [],
  accessUrls: [],
  customSources: [],
  selectedSourceIds: new Set(),
  keywords: ["gemini", "claude code", "mcp", "api", "workflow"],
  items: [],
  generatedAt: "",
  activeItemId: null,
  translations: {},
  listTranslated: false
};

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
  perSourceValue: document.querySelector("#per-source-value")
};

boot();

async function boot() {
  bindEvents();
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
    state.keywords = ["gemini", "claude code", "mcp", "api", "workflow"];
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
      description: "你自訂的 Gemini / Claude Code 相關來源"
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
