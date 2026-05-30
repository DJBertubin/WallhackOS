'use strict';
/**
 * ALL site-specific URLs and DOM selectors live here, on purpose.
 * When Amazon / Helium10 change their layout (they will), you only edit THIS file.
 *
 * HOW TO GET REAL SELECTORS FAST:
 *   npm run codegen -- https://sellercentral.amazon.com
 * Playwright opens a browser + an inspector that prints a selector for anything
 * you click. Paste those selectors below. See README "Tuning selectors".
 *
 * The selectors below are best-effort starting points. They are NOT guaranteed to
 * match your live, logged-in pages because those pages cannot be inspected without
 * your account. Expect to adjust them once.
 */

module.exports = {
  // Marketplace -> which Amazon "realm" it lives in. Seller Central & Ads are per-realm.
  // Wallhack regions in the dashboard: USA, Canada, Japan, Europe, UK.
  realms: {
    USA:    { sc: 'https://sellercentral.amazon.com',    ads: 'https://advertising.amazon.com',     mp: 'US' },
    Canada: { sc: 'https://sellercentral.amazon.ca',     ads: 'https://advertising.amazon.com',     mp: 'CA' },
    UK:     { sc: 'https://sellercentral.amazon.co.uk',  ads: 'https://advertising.amazon.co.uk',   mp: 'UK' },
    Europe: { sc: 'https://sellercentral-europe.amazon.com', ads: 'https://advertising.amazon.co.uk', mp: 'DE' },
    Japan:  { sc: 'https://sellercentral.amazon.co.jp',  ads: 'https://advertising.amazon.co.jp',    mp: 'JP' },
  },

  helium10: {
    base: 'https://members.helium10.com',
    keywordTracker: 'https://members.helium10.com/keyword-tracker',
    // Selectors for the Keyword Tracker rank table (TUNE THESE):
    sel: {
      searchAsinInput: 'input[placeholder*="ASIN" i], input[name="asin"]',
      rankRow: 'table tbody tr',
      keywordCell: 'td:nth-child(1)',
      rankCell: 'td[data-column="rank"], td:nth-child(2)',
      changeCell: 'td[data-column="change"], td:nth-child(3)',
    },
  },

  sellerCentral: {
    // Business Reports -> Detail Page Sales & Traffic by Child Item
    businessReportPath: '/business-reports',
    sel: {
      searchBox: 'input[type="search"], input[placeholder*="search" i]',
      table: 'table',
      row: 'table tbody tr',
      asinCell: 'td:nth-child(1)',
      sessionsCell: 'td[aria-label*="Sessions" i]',
      cvrCell: 'td[aria-label*="Conversion" i], td[aria-label*="Unit Session" i]',
      buyBoxCell: 'td[aria-label*="Buy Box" i], td[aria-label*="Featured Offer" i]',
    },
    // Manage Inventory (for OOS / suppressed status)
    inventoryPath: '/inventory',
    invSel: {
      searchBox: 'input[placeholder*="Search" i]',
      statusBadge: '[class*="status" i], td[aria-label*="Status" i]',
      availableCell: 'td[aria-label*="Available" i]',
    },
    // Product detail page (price, rating, review count) - public PDP via /dp/ASIN
  },

  ads: {
    // Sponsored Products campaign manager
    campaignsPath: '/cm/campaigns',
    sel: {
      dateRangeButton: 'button[data-testid*="date" i], [aria-label*="date range" i]',
      table: 'table',
      row: 'table tbody tr',
      nameCell: 'td:nth-child(2)',
      spendCell: 'td[aria-label*="Spend" i]',
      salesCell: 'td[aria-label*="Sales" i]',
      acosCell: 'td[aria-label*="ACOS" i], td[aria-label*="ACoS" i]',
    },
  },

  brandAnalytics: {
    // Brand Analytics -> Search Query Performance (under SC)
    sqpPath: '/brand-analytics/dashboard',
    sel: {
      asinInput: 'input[placeholder*="ASIN" i]',
      table: 'table',
      row: 'table tbody tr',
      queryCell: 'td:nth-child(1)',
      impressionShareCell: 'td[aria-label*="Impression" i]',
      purchaseShareCell: 'td[aria-label*="Purchase" i]',
    },
  },

  // Politeness / anti-throttle. Stay human-paced; do not hammer.
  pacing: { minDelayMs: 1200, maxDelayMs: 2800, navTimeoutMs: 45000 },
};
