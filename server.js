const express = require("express");
const os = require("os");
const path = require("path");
const cheerio = require("cheerio");
const xml2js = require("xml2js");

const app = express();
const PORT = process.env.PORT || 3210;
const HOST = process.env.HOST || "0.0.0.0";

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const DEFAULT_SOURCES = [
  {
    id: "gemini-cli-repo",
    name: "GitHub: Gemini CLI",
    type: "single",
    url: "https://github.com/google-gemini/gemini-cli",
    kind: "repo",
    description: "可直接安裝使用的 Gemini CLI 開源專案"
  },
  {
    id: "mcp-servers-repo",
    name: "GitHub: MCP Servers",
    type: "single",
    url: "https://github.com/modelcontextprotocol/servers",
    kind: "repo",
    description: "官方 MCP server 範例與可直接接入的伺服器"
  },
  {
    id: "awesome-claude-code-repo",
    name: "GitHub: Awesome Claude Code",
    type: "single",
    url: "https://github.com/subinium/awesome-claude-code",
    kind: "repo",
    description: "Claude Code 工具、技能、MCP 與工作流集合"
  },
  {
    id: "claude-code-settings-repo",
    name: "GitHub: Claude Code Settings",
    type: "single",
    url: "https://github.com/feiskyer/claude-code-settings",
    kind: "repo",
    description: "現成可用的 Claude Code 設定、commands、agents"
  },
  {
    id: "claude-code-overview",
    name: "Claude Code Overview",
    type: "single",
    url: "https://docs.anthropic.com/en/docs/claude-code/overview",
    kind: "docs",
    description: "Claude Code 官方總覽與能力介紹"
  },
  {
    id: "claude-code-getting-started",
    name: "Claude Code Getting Started",
    type: "single",
    url: "https://docs.anthropic.com/en/docs/claude-code/getting-started",
    kind: "docs",
    description: "Claude Code 安裝、登入與快速開始"
  },
  {
    id: "claude-code-settings",
    name: "Claude Code Settings",
    type: "single",
    url: "https://docs.anthropic.com/en/docs/claude-code/settings",
    kind: "docs",
    description: "Claude Code 設定檔、config 指令與環境變數"
  },
  {
    id: "gemini-quickstart",
    name: "Gemini API Quickstart",
    type: "single",
    url: "https://ai.google.dev/gemini-api/docs/quickstart",
    kind: "docs",
    description: "Gemini API 安裝、金鑰與第一個請求"
  },
  {
    id: "gemini-live-api",
    name: "Gemini Live API Guide",
    type: "single",
    url: "https://ai.google.dev/gemini-api/docs/live",
    kind: "docs",
    description: "Gemini 即時互動 API 教學"
  },
  {
    id: "gemini-api-reference",
    name: "Gemini API Reference",
    type: "single",
    url: "https://ai.google.dev/api",
    kind: "docs",
    description: "Gemini API 端點、語法與參數參考"
  }
];

app.get("/api/sources", (_req, res) => {
  res.json({ sources: DEFAULT_SOURCES });
});

app.get("/api/meta", (req, res) => {
  res.json({
    port: PORT,
    accessUrls: getAccessUrls(PORT, req)
  });
});

app.post("/api/translate", async (req, res) => {
  try {
    const text = cleanText(req.body.text || "");
    const target = String(req.body.target || "zh-TW");
    if (!text) {
      return res.status(400).json({ error: "missing_text", message: "Text is required." });
    }

    const translatedText = await translateText(text, target);
    res.json({ translatedText, target });
  } catch (error) {
    res.status(500).json({
      error: "translate_failed",
      message: error.message || "Unable to translate text."
    });
  }
});

app.post("/api/translate-batch", async (req, res) => {
  try {
    const target = String(req.body.target || "zh-TW");
    const items = Array.isArray(req.body.items) ? req.body.items.slice(0, 30) : [];
    const translations = await mapWithConcurrency(items, 4, async (item) => {
      const title = cleanText(item.title || "");
      const summary = cleanText(item.summary || "");
      const combined = [title, summary].filter(Boolean).join("\n---\n");
      if (!combined) {
        return { id: item.id, title: "", summary: "" };
      }

      const translated = await translateText(combined, target);
      const [translatedTitle = "", translatedSummary = ""] = translated.split("\n---\n");
      return {
        id: item.id,
        title: translatedTitle.trim(),
        summary: translatedSummary.trim()
      };
    });

    res.json({ target, translations });
  } catch (error) {
    res.status(500).json({
      error: "translate_batch_failed",
      message: error.message || "Unable to translate items."
    });
  }
});

app.post("/api/crawl", async (req, res) => {
  try {
    const selectedSources = normalizeSources(req.body.sources);
    const keywords = normalizeKeywords(req.body.keywords);
    const perSourceLimit = clamp(Number(req.body.perSourceLimit) || 5, 1, 10);

    const sourceResults = await Promise.all(
      selectedSources.map(async (source) => {
        try {
          const items = await fetchSourceItems(source, perSourceLimit, keywords);
          return { source, items, ok: true };
        } catch (error) {
          return {
            source,
            items: [],
            ok: false,
            error: error.message || `Failed to fetch ${source.name}`
          };
        }
      })
    );

    const items = sourceResults
      .flatMap((entry) => entry.items)
      .filter((item) => item && item.title && item.url)
      .sort((a, b) => b.score - a.score || compareDates(b.date, a.date))
      .slice(0, 30);

    res.json({
      generatedAt: new Date().toISOString(),
      keywords,
      stats: buildStats(items),
      warnings: sourceResults
        .filter((entry) => !entry.ok)
        .map((entry) => ({ source: entry.source.name, message: entry.error })),
      items
    });
  } catch (error) {
    res.status(500).json({
      error: "crawl_failed",
      message: error.message || "Unable to crawl sources."
    });
  }
});

function normalizeSources(input) {
  if (!Array.isArray(input) || input.length === 0) {
    return DEFAULT_SOURCES;
  }

  return input
    .map((source) => {
      const fallback = DEFAULT_SOURCES.find((item) => item.id === source.id);
      if (fallback) {
        return fallback;
      }

      if (!source.url) {
        return null;
      }

      return {
        id: source.id || source.url,
        name: source.name || source.url,
        type: source.type || inferSourceType(source.url),
        url: source.url,
        kind: source.kind || "custom",
        description: source.description || "自訂來源"
      };
    })
    .filter(Boolean);
}

function normalizeKeywords(input) {
  return Array.isArray(input)
    ? input
        .map((item) => String(item || "").trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 12)
    : [];
}

function inferSourceType(url) {
  if (/youtube\.com|youtu\.be/i.test(url)) {
    return "youtube";
  }
  if (/docs\.anthropic\.com|ai\.google\.dev\/api|ai\.google\.dev\/gemini-api/i.test(url)) {
    return "single";
  }
  return /rss|atom|xml|arxiv\.org\/api/i.test(url) ? "atom" : "html";
}

async function fetchSourceItems(source, limit, keywords) {
  if (source.type === "youtube") {
    const feedUrl = await resolveYouTubeFeedUrl(source.url);
    const feedResponse = await fetch(feedUrl, {
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; AIKnowledgeDashboard/1.0)"
      }
    });

    if (!feedResponse.ok) {
      throw new Error(`Failed to fetch ${source.name}: ${feedResponse.status}`);
    }

    return parseFeed(await feedResponse.text(), { ...source, url: feedUrl }, limit, keywords);
  }

  if (source.type === "single") {
    const singleResponse = await fetch(source.url, {
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; AIKnowledgeDashboard/1.0)"
      }
    });

    if (!singleResponse.ok) {
      throw new Error(`Failed to fetch ${source.name}: ${singleResponse.status}`);
    }

    return parseSinglePage(await singleResponse.text(), source, keywords);
  }

  const response = await fetch(source.url, {
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; AIKnowledgeDashboard/1.0)"
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${source.name}: ${response.status}`);
  }

  const body = await response.text();

  if (source.type === "atom" || looksLikeXml(body)) {
    return parseFeed(body, source, limit, keywords);
  }

  return parseHtmlListing(body, source, limit, keywords);
}

async function resolveYouTubeFeedUrl(url) {
  if (/feeds\/videos\.xml/i.test(url)) {
    return url;
  }

  const response = await fetch(url, {
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; AIKnowledgeDashboard/1.0)"
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to resolve YouTube channel: ${response.status}`);
  }

  const html = await response.text();
  const linkMatch =
    html.match(/<link[^>]+rel="alternate"[^>]+type="application\/rss\+xml"[^>]+href="([^"]+)"/i) ||
    html.match(/"rssUrl":"([^"]+)"/i);
  if (linkMatch?.[1]) {
    return decodeHtmlEntities(linkMatch[1].replace(/\\u0026/g, "&").replace(/\\/g, ""));
  }

  const channelIdMatch = html.match(/"channelId":"(UC[a-zA-Z0-9_-]+)"/i);
  if (channelIdMatch?.[1]) {
    return `https://www.youtube.com/feeds/videos.xml?channel_id=${channelIdMatch[1]}`;
  }

  throw new Error("Unable to resolve YouTube feed.");
}

async function translateText(text, target) {
  const url = new URL("https://translate.googleapis.com/translate_a/single");
  url.searchParams.set("client", "gtx");
  url.searchParams.set("sl", "auto");
  url.searchParams.set("tl", target);
  url.searchParams.set("dt", "t");
  url.searchParams.set("q", text);

  const response = await fetch(url, {
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; AIKnowledgeDashboard/1.0)"
    }
  });

  if (!response.ok) {
    throw new Error(`Translate request failed: ${response.status}`);
  }

  const payload = await response.json();
  const segments = Array.isArray(payload?.[0]) ? payload[0] : [];
  const translatedText = segments
    .map((entry) => Array.isArray(entry) ? entry[0] : "")
    .join("")
    .trim();

  if (!translatedText) {
    throw new Error("No translated text returned.");
  }

  return translatedText;
}

function looksLikeXml(body) {
  return /^\s*</.test(body) && /<(rss|feed|rdf)/i.test(body);
}

async function parseFeed(xml, source, limit, keywords) {
  const parser = new xml2js.Parser({ explicitArray: false, mergeAttrs: true });
  const parsed = await parser.parseStringPromise(xml);
  const entries = parsed?.feed?.entry
    ? [].concat(parsed.feed.entry)
    : parsed?.rss?.channel?.item
      ? [].concat(parsed.rss.channel.item)
      : [];

  const items = entries.slice(0, limit).map((entry, index) => {
    const rawLink = Array.isArray(entry.link)
      ? entry.link.find((item) => item.rel === "alternate") || entry.link[0]
      : entry.link;
    const href = typeof rawLink === "string" ? rawLink : rawLink?.href;
    const summary = cleanText(
      entry.summary?._ ||
      entry.summary ||
      entry.description ||
      entry["content:encoded"] ||
      entry["media:group"]?.["media:description"] ||
      ""
    );
    const title = cleanText(entry.title?._ || entry.title || "");
    const date = entry.updated || entry.published || entry.pubDate || "";
    return scoreItem({
      id: `${source.id}-${index}`,
      title,
      url: href,
      date,
      source: source.name,
      sourceKind: source.kind,
      summary: summarizeText(summary, keywords),
      rawText: summary,
      tags: extractTags(`${title} ${summary}`, source, keywords),
      keywords
    });
  });

  return items.filter(Boolean);
}

function parseSinglePage(html, source, keywords) {
  const $ = cheerio.load(html);
  $("script, style, noscript, nav, aside, footer, svg, button").remove();
  const readmeText = cleanText(
    $("article.markdown-body, article.entry-content, #readme, #repo-content-pjax-container")
      .first()
      .text()
  );
  const metaTitle = cleanText(
    $('meta[property="og:title"]').attr("content") ||
    $('meta[name="twitter:title"]').attr("content") ||
    ""
  );
  const githubRepoTitle = cleanText($("strong[itemprop='name'] a").first().text());
  const title = normalizeTitle(
    githubRepoTitle ||
    metaTitle ||
    cleanText($("h1").first().text()) ||
    cleanText($("title").first().text()) ||
    source.name
  );
  const focusedText = cleanText(
    $("main p, main li, main h2, main h3, article p, article li, article h2, article h3")
      .map((_, node) => $(node).text())
      .get()
      .join(" ")
  );
  const bodyText =
    readmeText ||
    focusedText ||
    cleanText($("main").text() || $("article").text() || $("body").text());
  const summary = summarizeText(bodyText, keywords) || bodyText.slice(0, 320);
  const date = findDateText(bodyText) || "";

  return [
    scoreItem({
      id: `${source.id}-0`,
      title,
      url: source.url,
      date,
      source: source.name,
      sourceKind: source.kind,
      summary,
      rawText: bodyText,
      tags: extractTags(`${title} ${bodyText}`, source, keywords),
      keywords
    })
  ].filter(Boolean);
}

function parseHtmlListing(html, source, limit, keywords) {
  const $ = cheerio.load(html);
  const candidates = [];
  const seen = new Set();

  $("article a[href], main a[href], section a[href], li a[href]").each((_, node) => {
    const anchor = $(node);
    const href = absolutizeUrl(anchor.attr("href"), source.url);
    const container = anchor.closest("article, li, div, section");
    const heading = cleanText(container.find("h1, h2, h3, h4").first().text());
    const title = normalizeTitle(heading || anchor.text());
    if (!href || !title || title.length < 18) {
      return;
    }
    if (!isUsefulArticleLink(href, source.url) || seen.has(href)) {
      return;
    }

    const textBlob = cleanText(container.text());
    const date = findDateText(container.text()) || findDateText(anchor.parent().text()) || "";

    seen.add(href);
    candidates.push({
      title,
      url: href,
      date,
      source: source.name,
      sourceKind: source.kind,
      summary: summarizeText(textBlob, keywords),
      rawText: textBlob
    });
  });

  return candidates
    .slice(0, limit)
    .map((item, index) =>
      scoreItem({
        ...item,
        id: `${source.id}-${index}`,
        tags: extractTags(`${item.title} ${item.rawText}`, source, keywords),
        keywords
      })
    )
    .filter(Boolean);
}

function isUsefulArticleLink(url, sourceUrl) {
  if (!url.startsWith("http")) {
    return false;
  }

  const lower = url.toLowerCase();
  if (/\.(jpg|jpeg|png|gif|svg|webp|pdf|mp4)$/i.test(lower)) {
    return false;
  }
  if (/(privacy|terms|about|careers|contact|login|signup|authors?)/i.test(lower)) {
    return false;
  }

  try {
    const linkHost = new URL(url).host;
    const sourceHost = new URL(sourceUrl).host;
    return linkHost === sourceHost;
  } catch (_error) {
    return false;
  }
}

function findDateText(text) {
  const match = text.match(
    /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s+\d{4}\b|\b\d{4}-\d{2}-\d{2}\b/i
  );
  return match ? match[0] : "";
}

function summarizeText(text, keywords) {
  const normalized = cleanText(text);
  if (!normalized) {
    return "";
  }

  const sentences = normalized
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 40);

  if (sentences.length === 0) {
    return normalized.slice(0, 220);
  }

  const scored = sentences.map((sentence) => ({
    sentence,
    score: sentenceScore(sentence, keywords)
  }));

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((item) => item.sentence)
    .join(" ")
    .slice(0, 320);
}

function sentenceScore(sentence, keywords) {
  const lower = sentence.toLowerCase();
  let score = Math.min(sentence.length / 80, 3);
  const topicalBoosts = [
    "model", "agent", "benchmark", "research", "paper", "safety", "tool",
    "dataset", "evaluation", "reasoning", "multimodal", "open source", "deployment"
  ];

  for (const word of topicalBoosts) {
    if (lower.includes(word)) {
      score += 1.5;
    }
  }
  for (const keyword of keywords) {
    if (lower.includes(keyword)) {
      score += 3;
    }
  }
  return score;
}

function scoreItem(item) {
  const haystack = `${item.title} ${item.summary} ${item.rawText}`.toLowerCase();
  let score = 10;

  const kindBoost = {
    repo: 9,
    research: 5,
    paper: 6,
    safety: 4,
    product: 3,
    docs: 7,
    video: 3,
    custom: 2
  };
  score += kindBoost[item.sourceKind] || 0;

  for (const keyword of item.keywords) {
    if (haystack.includes(keyword)) {
      score += 6;
    }
  }

  const insightTerms = [
    "install", "installation", "quickstart", "setup", "config", "settings", "example",
    "examples", "syntax", "command", "cli", "github", "repository", "template",
    "boilerplate", "starter", "mcp", "sdk", "api", "workflow", "research", "paper",
    "study", "benchmark", "agent", "evaluation", "dataset", "reasoning", "inference",
    "training", "open source", "release", "safety"
  ];

  for (const term of insightTerms) {
    if (haystack.includes(term)) {
      score += 1.5;
    }
  }

  return {
    id: item.id,
    title: item.title,
    url: item.url,
    date: item.date,
    source: item.source,
    sourceKind: item.sourceKind,
    summary: item.summary,
    tags: item.tags,
    score: Number(score.toFixed(1))
  };
}

function extractTags(text, source, keywords) {
  const lower = cleanText(text).toLowerCase();
  const tags = new Set([source.kind]);
  const mappings = [
    ["agent", "Agent"],
    ["reasoning", "Reasoning"],
    ["claude code", "Claude Code"],
    ["gemini", "Gemini"],
    ["mcp", "MCP"],
    ["workflow", "Workflow"],
    ["install", "Install"],
    ["setup", "Setup"],
    ["settings", "Settings"],
    ["config", "Config"],
    ["example", "Example"],
    ["github", "GitHub"],
    ["repository", "Repository"],
    ["quickstart", "Quickstart"],
    ["getting started", "Getting Started"],
    ["api", "API"],
    ["sdk", "SDK"],
    ["cli", "CLI"],
    ["safety", "Safety"],
    ["policy", "Policy"],
    ["benchmark", "Benchmark"],
    ["multimodal", "Multimodal"],
    ["robot", "Robotics"],
    ["video", "Video"],
    ["open source", "Open Source"],
    ["dataset", "Dataset"],
    ["paper", "Paper"]
  ];

  for (const [needle, label] of mappings) {
    if (lower.includes(needle)) {
      tags.add(label);
    }
  }

  for (const keyword of keywords) {
    if (lower.includes(keyword)) {
      tags.add(keyword);
    }
  }

  return Array.from(tags).slice(0, 5);
}

function buildStats(items) {
  const total = items.length;
  const averageScore = total
    ? Number((items.reduce((sum, item) => sum + item.score, 0) / total).toFixed(1))
    : 0;
  const sourceCounts = {};
  const tagCounts = {};

  items.forEach((item) => {
    sourceCounts[item.source] = (sourceCounts[item.source] || 0) + 1;
    item.tags.forEach((tag) => {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    });
  });

  const topSources = Object.entries(sourceCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => ({ name, count }));

  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({ name, count }));

  return { total, averageScore, topSources, topTags };
}

function cleanText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .replace(/<[^>]+>/g, " ")
    .trim();
}

function decodeHtmlEntities(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&#x2F;/g, "/");
}

function normalizeTitle(value) {
  return cleanText(value)
    .replace(/\s+(?:\d+\s+days?\s+ago.*)$/i, "")
    .replace(/\b(?:Product|Announcements|Research|Policy|Company|Engineering)(?:\s*[A-Z][a-z]{2}\s+\d{1,2},\s+\d{4})?.*$/i, "")
    .trim();
}

function absolutizeUrl(url, base) {
  try {
    return new URL(url, base).toString();
  } catch (_error) {
    return "";
  }
}

function compareDates(a, b) {
  const aTime = Date.parse(a || "") || 0;
  const bTime = Date.parse(b || "") || 0;
  return aTime - bTime;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const currentIndex = cursor;
      cursor += 1;
      results[currentIndex] = await mapper(items[currentIndex], currentIndex);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length || 1) }, () => worker())
  );
  return results;
}

function getAccessUrls(port, req) {
  const urls = [{ label: "This device", url: `http://localhost:${port}` }];
  const interfaces = os.networkInterfaces();

  Object.values(interfaces).forEach((entries) => {
    (entries || []).forEach((entry) => {
      if (entry.family === "IPv4" && !entry.internal) {
        urls.push({
          label: "Same Wi-Fi",
          url: `http://${entry.address}:${port}`
        });
      }
    });
  });

  if (req?.headers?.host) {
    urls.unshift({
      label: "Current browser",
      url: `${req.protocol}://${req.headers.host}`
    });
  }

  const seen = new Set();
  return urls.filter((item) => {
    if (seen.has(item.url)) {
      return false;
    }
    seen.add(item.url);
    return true;
  });
}

app.listen(PORT, HOST, () => {
  console.log(`AI knowledge dashboard running on http://localhost:${PORT}`);
});
