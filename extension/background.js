// Service worker — handles messages between content script and popup

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'ADS_SCRAPED') {
    // Persist scraped ads to storage, merging with existing data
    chrome.storage.local.get(['ads'], (result) => {
      const existing = result.ads || [];
      const merged = mergeAds(existing, message.ads);
      chrome.storage.local.set({ ads: merged }, () => {
        sendResponse({ ok: true, total: merged.length });
      });
    });
    return true; // keep channel open for async sendResponse
  }

  if (message.type === 'CLEAR_ADS') {
    chrome.storage.local.set({ ads: [] }, () => {
      sendResponse({ ok: true });
    });
    return true;
  }
});

/**
 * Merge incoming ads with stored ones, deduplicating by ad id.
 * Updates existing entries in-place so scores stay fresh.
 */
function mergeAds(existing, incoming) {
  const map = new Map(existing.map((ad) => [ad.id, ad]));
  for (const ad of incoming) {
    map.set(ad.id, ad);
  }
  return Array.from(map.values());
}
