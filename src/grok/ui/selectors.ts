/**
 * Centralized Grok UI selectors with fallbacks
 * Based on grok.com web UI structure
 */

export const SELECTORS = {
  // Prompt editor (TipTap contenteditable)
  promptEditor: [
    'form .tiptap.ProseMirror[contenteditable="true"]',
    'div.query-bar .ProseMirror[contenteditable="true"]',
    'div.ProseMirror[contenteditable="true"][tabindex="0"]',
  ],

  // Prompt form container
  promptForm: [
    'div.w-full.mb-3 form.w-full',
    'form.w-full.text-base',
    'form.w-full',
  ],

  // Submit button (fallback only - prefer Enter key)
  submitButton: [
    'form button[type="submit"]',
    'form button:has-text("Submit")',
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

  // Auth/captcha indicators
  loginButton: 'button:has-text("Log in")',
  captchaFrame: 'iframe[src*="captcha"]',
};

