// scorer.js — pure functions, no DOM dependencies
// Computes a "winner score" (0–100) for each ad based on winner signals.

'use strict';

const WEIGHTS = {
  longevity: 40,    // days running  → up to 40 pts
  variations: 25,   // ad variations → up to 25 pts
  active: 20,       // still active  → 20 pts flat
  media: 10,        // has image/vid → 10 pts flat
  cta: 5,           // has CTA text  →  5 pts flat
};

/**
 * Score a single ad object.
 * Returns the same object with a `score` and `signals` breakdown added.
 */
function scoreAd(ad) {
  const now = Date.now();

  // ── Longevity (days since first seen) ─────────────────────────────────────
  let longevityDays = 0;
  if (ad.startDate) {
    const ms = now - new Date(ad.startDate).getTime();
    longevityDays = Math.max(0, Math.floor(ms / 86_400_000));
  }
  // Logarithmic scale: 30 days ≈ max points
  const longevityScore = Math.min(
    WEIGHTS.longevity,
    Math.round((Math.log1p(longevityDays) / Math.log1p(30)) * WEIGHTS.longevity)
  );

  // ── Variations ────────────────────────────────────────────────────────────
  // 1 variation = 0 pts, scales to max at 5+
  const varScore = Math.min(
    WEIGHTS.variations,
    Math.round(((ad.variations - 1) / 4) * WEIGHTS.variations)
  );

  // ── Flat signals ──────────────────────────────────────────────────────────
  const activeScore = ad.isActive ? WEIGHTS.active : 0;
  const mediaScore  = ad.hasMedia ? WEIGHTS.media  : 0;
  const ctaScore    = ad.cta      ? WEIGHTS.cta    : 0;

  const total = longevityScore + varScore + activeScore + mediaScore + ctaScore;

  return {
    ...ad,
    score: total,
    signals: {
      longevityDays,
      longevityScore,
      varScore,
      activeScore,
      mediaScore,
      ctaScore,
    },
  };
}

/**
 * Score an array of ads and return them sorted by score descending.
 */
function scoreAndSort(ads) {
  return ads.map(scoreAd).sort((a, b) => b.score - a.score);
}

// Export for use in popup.js (loaded as a regular <script> module)
if (typeof module !== 'undefined') {
  module.exports = { scoreAd, scoreAndSort, WEIGHTS };
}
