// Content script — runs on https://www.facebook.com/ads/library/*
// Scrapes visible ad cards and sends structured data to the background worker.

(function () {
  'use strict';

  // Prevent multiple injections
  if (window.__fbAdsScorerActive) return;
  window.__fbAdsScorerActive = true;

  // ─── Selectors ────────────────────────────────────────────────────────────
  // These are best-effort selectors for the Ads Library DOM.
  // Facebook changes its markup regularly; adjust as needed.
  const CARD_SELECTOR = '[data-testid="ad-card"], ._7jyg, .x8istock';
  const LIBRARY_ID_ATTR = 'data-ad-preview-id';

  // ─── Main scrape function ──────────────────────────────────────────────────
  function scrapeAds() {
    const cards = document.querySelectorAll(CARD_SELECTOR);
    if (!cards.length) {
      // Fallback: grab anything that looks like an ad card by structure
      return scrapeAdsFallback();
    }
    return Array.from(cards).map(parseCard).filter(Boolean);
  }

  function parseCard(card) {
    try {
      const id =
        card.getAttribute(LIBRARY_ID_ATTR) ||
        card.querySelector('[id]')?.id ||
        generateId(card.textContent);

      const advertiserEl =
        card.querySelector('[data-ad-preview-id]') ||
        card.querySelector('strong, b, h2, h3') ||
        card.querySelector('a[href*="facebook.com"]');

      const advertiser = advertiserEl?.textContent?.trim() || 'Unknown';

      // Ad body / headline
      const bodyEl = card.querySelector(
        '[data-testid="ad-preview-text"], p, .x1lliihq'
      );
      const body = bodyEl?.textContent?.trim() || '';

      // Started running date — text like "Started running on Jan 1, 2024"
      const startedText = findText(card, /started running on/i);
      const startDate = parseStartDate(startedText);

      // Active status
      const activeEl = findEl(card, /active/i);
      const isActive = !!activeEl;

      // Number of ad variations (platforms / formats shown)
      const variationEls = card.querySelectorAll(
        '[data-testid="ad-format-label"], .xdj266r'
      );
      const variations = Math.max(variationEls.length, 1);

      // CTA button text (signals engagement intent)
      const ctaEl = card.querySelector('button, [role="button"]');
      const cta = ctaEl?.textContent?.trim() || '';

      // Image/video presence
      const hasMedia =
        !!card.querySelector('img[src*="fbcdn"], video') || false;

      return {
        id,
        advertiser,
        body: body.slice(0, 300),
        startDate,
        isActive,
        variations,
        cta,
        hasMedia,
        scrapedAt: Date.now(),
        url: location.href,
      };
    } catch {
      return null;
    }
  }

  // Fallback: scan all text blocks on the page for ad-like patterns
  function scrapeAdsFallback() {
    const results = [];
    const seen = new Set();

    document.querySelectorAll('div[role="article"]').forEach((el) => {
      const text = el.textContent;
      if (!text.includes('Started running') && !text.includes('Active')) return;
      const id = generateId(text);
      if (seen.has(id)) return;
      seen.add(id);

      const startedText = findText(el, /started running on/i);
      results.push({
        id,
        advertiser: el.querySelector('a')?.textContent?.trim() || 'Unknown',
        body: text.slice(0, 300).trim(),
        startDate: parseStartDate(startedText),
        isActive: /active/i.test(text),
        variations: 1,
        cta: '',
        hasMedia: !!el.querySelector('img, video'),
        scrapedAt: Date.now(),
        url: location.href,
      });
    });

    return results;
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────
  function findText(root, regex) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (regex.test(node.textContent)) return node.textContent;
    }
    return '';
  }

  function findEl(root, regex) {
    return Array.from(root.querySelectorAll('*')).find((el) =>
      regex.test(el.textContent)
    );
  }

  function parseStartDate(text) {
    // e.g. "Started running on January 3, 2024"
    const match = text.match(
      /(\w+ \d{1,2},?\s*\d{4})|(\d{1,2}\/\d{1,2}\/\d{4})/
    );
    if (!match) return null;
    const d = new Date(match[0]);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }

  function generateId(text) {
    // Simple non-crypto hash for deduplication
    let h = 0;
    for (let i = 0; i < Math.min(text.length, 200); i++) {
      h = (Math.imul(31, h) + text.charCodeAt(i)) >>> 0;
    }
    return 'ad_' + h.toString(36);
  }

  // ─── Communication ─────────────────────────────────────────────────────────
  function sendAds(ads) {
    if (!ads.length) return;
    chrome.runtime.sendMessage({ type: 'ADS_SCRAPED', ads }, (resp) => {
      if (chrome.runtime.lastError) return;
      console.log(`[FB Ads Scorer] Sent ${ads.length} ads. Total stored: ${resp?.total}`);
    });
  }

  // ─── Observe DOM for lazy-loaded ads ──────────────────────────────────────
  let debounceTimer;
  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const ads = scrapeAds();
      sendAds(ads);
    }, 800);
  });

  observer.observe(document.body, { childList: true, subtree: true });

  // Initial scrape after a short delay (let FB render first batch)
  setTimeout(() => {
    const ads = scrapeAds();
    sendAds(ads);
  }, 2000);

  // Expose manual trigger for popup to call via scripting.executeScript
  window.__fbAdsScrape = () => {
    const ads = scrapeAds();
    sendAds(ads);
    return ads.length;
  };
})();
