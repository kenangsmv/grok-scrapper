/**
 * Centralized Grok UI selectors with fallbacks
 * Based on grok.com web UI structure
 */

export const SELECTORS = {
  // Prompt editor (textarea, input, or contenteditable)
  promptEditor: [
    // Best: explicit aria-label
    'textarea[aria-label]',
    'input[aria-label]',

    // Scoped to query bar to avoid accidental matches
    'div.query-bar textarea',
    'div.query-bar input',
    'div.query-bar [contenteditable="true"]',

    // More specific: query-bar + textarea with expected styling
    'div.query-bar textarea.w-full.bg-transparent',
    'div.query-bar input.w-full.bg-transparent',

    // Locale-specific label (Turkish)
    'textarea[aria-label="Grok\'a her şeyi sor"]',
    'input[aria-label="Grok\'a her şeyi sor"]',

    // Fallback: any textarea inside the main prompt form
    'form.w-full textarea',
    'form.w-full input',
    'form.w-full [contenteditable="true"]',
  ],

  /**
   * Prompt form container
   * In the provided HTML, outer wrapper is: div.w-full.mb-3 > form.w-full.text-base...
   */
  promptForm: [
    // Most specific and stable based on your outerHTML
    'div.w-full.mb-3 > form.w-full.text-base',

    // Fallbacks
    'div.w-full.mb-3 form.w-full',
    'form.w-full.text-base',
    'form.w-full',
    'div.query-bar',
  ],

  /**
   * Submit button
   * Note: In your HTML, the submit button is inside a `div.hidden`
   * and can be disabled. So prefer Enter key on textarea.
   */
  submitButton: [
    // If sometimes becomes visible/enabled
    'form button[type="submit"][aria-label]',
    'form button[type="submit"]',
    'button[aria-label="Gönder"]',

    // Very specific fallback (even if hidden in some cases)
    'div.query-bar button[type="submit"]',
  ],

  /**
   * Helpful: Attach button (optional)
   */
  attachButton: [
    'button[aria-label="Ekle"]',
    'div.query-bar button.group\\/attach-button',
  ],

  /**
   * Optional: Voice mode button (optional)
   */
  voiceModeButton: [
    'button[aria-label="Ses moduna gir"]',
  ],

  /**
   * Prompt placeholder text (optional diagnostic)
   */
  promptPlaceholder: [
    'div.query-bar span.text-fg-secondary',
    'div.query-bar span:has-text("Ne bilmek istiyorsun?")',
  ],

  // Conversation container
  conversationContainer: '#last-reply-container',

  // Response item containers (user + assistant bubbles)
  responseItems: '#last-reply-container [id^="response-"]',

  // User prompt bubble text
  userBubbleText: [
    '#last-reply-container [id^="response-"] .message-bubble.bg-surface-l1 .response-content-markdown',
    '#last-reply-container [id^="response-"] .message-bubble.border-border-l1 .response-content-markdown',
  ],

  // Assistant response bubble text
  assistantBubbleText: [
    '#last-reply-container [id^="response-"] .message-bubble.w-full .response-content-markdown',
    '#last-reply-container [id^="response-"] .message-bubble.max-w-none .response-content-markdown',
  ],

  // Assistant response bubble root (for HTML snapshot)
  assistantBubbleRoot: [
    '#last-reply-container [id^="response-"] .message-bubble.w-full',
    '#last-reply-container [id^="response-"] .message-bubble.max-w-none',
  ],

  // Search results summary container
  searchResultsContainer: '#last-reply-container .search-results',

  // Search result chips (posts + web pages) - OLD structure
  searchResultChips: '#last-reply-container .search-results > div',

  // Sources chip (NEW structure based on actual HTML)
  // The chip that shows "X sources" with favicon stack
  sourcesChip: [
    'div.cursor-pointer[data-state="closed"]',
    'div.cursor-pointer.rounded-full:has(.truncate)',
    '.cursor-pointer.bg-surface-l1.border.border-border-l1',
  ],

  // X Posts chip (position-based for locale independence) - OLD
  xPostsChip: '#last-reply-container .search-results > div:nth-of-type(1)',

  // Web pages chip - OLD
  webPagesChip: '#last-reply-container .search-results > div:nth-of-type(2)',

  // Sources drawer (NEW structure - the aside that opens with search queries)
  sourcesDrawer: [
    'div.relative.h-full.w-full aside',
    'aside.max-h-\\[97dvh\\]',
    'aside.bg-surface-l1',
  ],

  // Accordion items in sources drawer (each search query group)
  sourcesAccordionItems: [
    'div[data-orientation="vertical"][data-state] button[data-radix-collection-item]',
    'button.group\\/accordion[data-radix-collection-item]',
  ],

  // Search query text in accordion button
  sourcesQueryText: '.font-semibold.italic.line-clamp-1',

  // Result count badge in accordion
  sourcesCountBadge: 'span.tabular-nums.font-mono',

  // Individual source links (when accordion is expanded)
  sourcesLinks: [
    'a[rel*="noopener"][target="_blank"]',
    'a.hover\\:underline[target="_blank"]',
  ],

  // Browsed URL indicator (shows a single URL that was directly accessed)
  browsedUrlLink: 'a[rel*="noopener"][target="_blank"].text-secondary',

  // Posts drawer (after clicking posts chip) - OLD structure
  postsDrawer: [
    'div.relative.h-full.w-full aside:has(a[href^="https://x.com/"][href*="/status/"])',
    'aside:has(a[href^="https://x.com/"][href*="/status/"])',
  ],

  // Post items in drawer - OLD structure
  postItems: 'aside:has(a[href^="https://x.com/"][href*="/status/"]) a[href^="https://x.com/"][href*="/status/"]',

  // Webpages drawer (after clicking web pages chip) - OLD structure
  webpagesDrawer: [
    'div.relative.h-full.w-full aside:has(a[rel*="nofollow"])',
    'aside:has(a[rel*="nofollow"])',
  ],

  // Webpage result items in drawer - OLD structure
  webpageItems: 'aside:has(a[rel*="nofollow"]) a[target="_blank"][rel*="nofollow"]',

  // Drawer close button
  drawerClose: [
    'aside button[aria-label="Kapat"]',
    'aside button:has(svg.lucide-x)',
  ],

  // Captcha indicator (kept for potential future blocking detection)
  captchaFrame: 'iframe[src*="captcha"]',
};

