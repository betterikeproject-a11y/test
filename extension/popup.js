'use strict';

// ── State ──────────────────────────────────────────────────────────────────
let allAds = [];

// ── DOM refs ───────────────────────────────────────────────────────────────
const adList      = document.getElementById('adList');
const emptyState  = document.getElementById('empty');
const statusEl    = document.getElementById('status');
const headerCount = document.getElementById('headerCount');
const searchEl    = document.getElementById('search');
const sortByEl    = document.getElementById('sortBy');
const filterEl    = document.getElementById('filterActive');
const scrapeBtn   = document.getElementById('scrapeBtn');
const clearBtn    = document.getElementById('clearBtn');

// ── Boot ───────────────────────────────────────────────────────────────────
loadAndRender();

// ── Event listeners ────────────────────────────────────────────────────────
searchEl.addEventListener('input',  render);
sortByEl.addEventListener('change', render);
filterEl.addEventListener('change', render);

scrapeBtn.addEventListener('click', async () => {
  scrapeBtn.disabled = true;
  scrapeBtn.textContent = 'Scraping…';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab?.url?.includes('facebook.com/ads/library')) {
      setStatus('⚠️ Please open the Facebook Ads Library first.');
      return;
    }

    // Inject content script if not already running, then call manual trigger
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    }).catch(() => {}); // ignore "already injected" errors

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.__fbAdsScrape?.() ?? 0,
    });

    const count = results?.[0]?.result ?? 0;
    setStatus(`Scraped ${count} ad(s) from page.`);
    // Give background a moment to persist before reloading
    setTimeout(loadAndRender, 600);
  } catch (err) {
    setStatus('Error: ' + err.message);
  } finally {
    scrapeBtn.disabled = false;
    scrapeBtn.textContent = 'Scrape page';
  }
});

clearBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'CLEAR_ADS' }, () => {
    allAds = [];
    render();
    setStatus('Cleared all ads.');
  });
});

// ── Data ───────────────────────────────────────────────────────────────────
function loadAndRender() {
  chrome.storage.local.get(['ads'], (result) => {
    allAds = result.ads || [];
    render();
  });
}

// ── Render ─────────────────────────────────────────────────────────────────
function render() {
  const query      = searchEl.value.trim().toLowerCase();
  const sortKey    = sortByEl.value;
  const activeMode = filterEl.value;

  // Score all ads
  let scored = scoreAndSort(allAds);

  // Filter
  if (query) {
    scored = scored.filter(
      (ad) =>
        ad.advertiser.toLowerCase().includes(query) ||
        ad.body.toLowerCase().includes(query)
    );
  }
  if (activeMode === 'active')   scored = scored.filter((ad) => ad.isActive);
  if (activeMode === 'inactive') scored = scored.filter((ad) => !ad.isActive);

  // Re-sort by chosen key (scoreAndSort already sorts by score by default)
  if (sortKey !== 'score') {
    scored.sort((a, b) => {
      if (sortKey === 'longevity')   return b.signals.longevityDays - a.signals.longevityDays;
      if (sortKey === 'variations')  return b.variations - a.variations;
      if (sortKey === 'scrapedAt')   return b.scrapedAt - a.scrapedAt;
      return 0;
    });
  }

  // Update header count
  headerCount.textContent = `${allAds.length} ad${allAds.length !== 1 ? 's' : ''}`;
  setStatus(`Showing ${scored.length} of ${allAds.length} ads`);

  // Clear existing cards (keep #empty node)
  Array.from(adList.children).forEach((child) => {
    if (child.id !== 'empty') child.remove();
  });

  if (!scored.length) {
    emptyState.style.display = 'block';
    return;
  }
  emptyState.style.display = 'none';

  const fragment = document.createDocumentFragment();
  scored.forEach((ad) => fragment.appendChild(buildCard(ad)));
  adList.appendChild(fragment);
}

// ── Card builder ───────────────────────────────────────────────────────────
function buildCard(ad) {
  const card = document.createElement('div');
  card.className = 'ad-card';

  const scoreClass =
    ad.score >= 70 ? 'score-high' : ad.score >= 40 ? 'score-mid' : 'score-low';

  const pills = [
    ad.isActive  ? `<span class="signal-pill on">Active</span>` : `<span class="signal-pill">Inactive</span>`,
    ad.signals.longevityDays
      ? `<span class="signal-pill on">${ad.signals.longevityDays}d running</span>`
      : '',
    ad.variations > 1
      ? `<span class="signal-pill on">${ad.variations} variations</span>`
      : `<span class="signal-pill">1 variation</span>`,
    ad.hasMedia  ? `<span class="signal-pill on">Media</span>`  : '',
    ad.cta       ? `<span class="signal-pill on">CTA: ${escHtml(ad.cta.slice(0, 20))}</span>` : '',
  ].filter(Boolean).join('');

  card.innerHTML = `
    <div class="ad-header">
      <span class="ad-advertiser" title="${escHtml(ad.advertiser)}">${escHtml(ad.advertiser)}</span>
      <span class="score-badge ${scoreClass}">${ad.score}/100</span>
    </div>
    <p class="ad-body">${escHtml(ad.body || '(no ad copy)')}</p>
    <div class="ad-signals">${pills}</div>
  `;

  return card;
}

// ── Helpers ────────────────────────────────────────────────────────────────
function setStatus(msg) {
  statusEl.textContent = msg;
}

function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
