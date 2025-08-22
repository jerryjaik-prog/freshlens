// ------- Config: RSS feeds (free & legal) -------
const FEEDS = {
  bbc: "https://feeds.bbci.co.uk/news/world/rss.xml",
  ndtv: "https://feeds.feedburner.com/ndtvnews-india-news",
  toi:  "https://timesofindia.indiatimes.com/rssfeedstopstories.cms",
  // Kerala (combine these two)
  mathrubhumi: "https://english.mathrubhumi.com/feeds/latest",
  manorama:   "https://www.onmanorama.com/news/rss"
};

// Use a free CORS passthrough for client-side fetches.
// If that service is down, switch to another (e.g. https://r.jina.ai/http://... for simple text).
const CORS = "https://api.allorigins.win/get?url=";

// ------- Helpers -------
function stripTags(html = "") {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || "";
}

function summarize(text, maxChars = 220) {
  const clean = stripTags(text).replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  // try to end on a sentence boundary within the limit
  const truncated = clean.slice(0, maxChars);
  const lastDot = Math.max(truncated.lastIndexOf(". "), truncated.lastIndexOf("! "), truncated.lastIndexOf("? "));
  return (lastDot > 60 ? truncated.slice(0, lastDot + 1) : truncated) + (lastDot > 60 ? "" : "…");
}

async function fetchRSS(url) {
  try {
    const res = await fetch(CORS + encodeURIComponent(url));
    if (!res.ok) throw new Error("Network error");
    const data = await res.json();
    const xml = new DOMParser().parseFromString(data.contents, "application/xml");
    const items = [...xml.querySelectorAll("item")].map(it => ({
      title: it.querySelector("title")?.textContent?.trim() || "Untitled",
      link:  it.querySelector("link")?.textContent?.trim() || "#",
      desc:  it.querySelector("description")?.textContent || ""
    }));
    return items;
  } catch (e) {
    console.error("RSS fetch failed:", url, e);
    return [];
  }
}

function renderCards(listEl, items, limit = 8) {
  listEl.innerHTML = "";
  items.slice(0, limit).forEach(item => {
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <a class="headline" href="${item.link}" target="_blank" rel="noopener noreferrer">
        ${item.title}
      </a>
      <p class="summary">${summarize(item.desc)}</p>
    `;
    listEl.appendChild(card);
  });
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "card";
    empty.innerHTML = `<div class="summary">No stories available right now.</div>`;
    listEl.appendChild(empty);
  }
}

function setUpdatedNow() {
  const el = document.getElementById("last-updated");
  const now = new Date();
  el.textContent = "Last updated: " + now.toLocaleTimeString();
}

// ------- Main loader -------
async function loadAll() {
  // parallel fetches
  const [bbc, ndtv, toi, mb, mm] = await Promise.all([
    fetchRSS(FEEDS.bbc),
    fetchRSS(FEEDS.ndtv),
    fetchRSS(FEEDS.toi),
    fetchRSS(FEEDS.mathrubhumi),
    fetchRSS(FEEDS.manorama)
  ]);

  // Render per source
  renderCards(document.getElementById("bbc-list"),  bbc);
  renderCards(document.getElementById("ndtv-list"), ndtv);
  renderCards(document.getElementById("toi-list"),  toi);

  // Kerala = combined & de-duplicated by title
  const keralaCombined = [...mb, ...mm];
  const seen = new Set();
  const keralaUnique = keralaCombined.filter(it => {
    const key = it.title.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  renderCards(document.getElementById("kerala-list"), keralaUnique);

  setUpdatedNow();
}

// Initial load + auto-refresh every 15s
loadAll();
setInterval(loadAll, 15000);
