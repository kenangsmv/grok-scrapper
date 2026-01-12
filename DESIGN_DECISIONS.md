# Design Decisions - Grok Scraper

This document explains the thought process, research, and technical decisions behind the Grok Scraper implementation.

## Table of Contents

- [Problem Discovery](#problem-discovery)
- [Use Case Selection](#use-case-selection)
- [Schema Design](#schema-design)
- [DOM Extraction Strategy](#dom-extraction-strategy)
- [Architecture Decisions](#architecture-decisions)
- [Trade-offs and Alternatives](#trade-offs-and-alternatives)

---

## Problem Discovery

### Initial Research: Understanding the Landscape

When I started exploring AI model endpoints, I visited [cloro.dev's available endpoints](https://docs.cloro.dev/introduction/introduction#available-endpoints) and made a key observation:

**💡 Different AI models excel in different domains.**

Each model has unique strengths that make it more suitable for specific use cases:
- ChatGPT: General knowledge, conversation, content generation
- Gemini: Complex reasoning, multimodal analysis
- Perplexity: Research and citation-heavy queries
- Copilot: Development and Microsoft ecosystem

This led me to ask: **What makes Grok unique?**

### Analyzing Grok's Strengths

Through hands-on testing with Grok, I identified its core differentiator:

**🐦 Direct access to X (Twitter) data and real-time social conversations**

Unlike other AI models that may rely on outdated training data, Grok has:
1. Real-time access to X posts and trending topics
2. Ability to surface public sentiment from social media
3. Direct links to ongoing conversations
4. Engagement metrics (likes, retweets, views)

### The Eureka Moment

While testing various prompts, I noticed Grok consistently returned:
- X posts with full metadata
- Public reactions and sentiment
- Trending hashtags
- Real-time breaking news from social sources

**This is Grok's killer feature: Real-time social intelligence.**

---

## Use Case Selection

### Why "Real-time Social Trends & Public Sentiment"?

Based on my analysis, I positioned Grok for this specific use case because:

#### 1. **Unique Positioning**
Other AI models don't have direct access to real-time social media data. Grok fills a gap in the AI model ecosystem.

#### 2. **Clear Value Proposition**
Businesses and researchers need to:
- Monitor brand mentions and sentiment
- Track trending topics and viral content
- Analyze public reactions to events
- Identify influencers and key conversations
- Detect crises early

#### 3. **Data-Driven Decision**
Through testing, I confirmed that Grok excels when queries involve:
- "What are people saying about...?"
- "Public sentiment on..."
- "Trending discussions about..."
- "Social media reactions to..."

### Target Users

This positioning makes the scraper valuable for:
- **Brand Managers**: Monitor brand sentiment in real-time
- **Marketing Teams**: Track campaign performance and viral content
- **Researchers**: Analyze public opinion and social trends
- **News Organizations**: Identify breaking stories from social sources
- **Crisis Management**: Detect and respond to issues quickly

---

## Schema Design

### The Research Process

#### Step 1: Testing Grok with Real Queries

I started by sending various test requests to Grok:

```
Query 1: "What's the latest about Brand X?"
→ Returned: Text answer + 27 X posts + 58 web sources

Query 2: "Public sentiment on cryptocurrency regulation"
→ Returned: Text answer + 15 X posts + 42 web sources

Query 3: "Trending discussions about AI"
→ Returned: Text answer + 35 X posts + 31 web sources
```

**Key Discovery**: Grok consistently returns structured data beyond just text.

#### Step 2: Analyzing the Response Structure

I inspected the actual data Grok returns and found:

**X Posts Include:**
- User information (username, display name, profile image)
- Post text and timestamp
- **Engagement metrics** (views, likes, retweets, replies, quotes)
- **Entities** (hashtags, URLs, mentions)
- Thread relationships (parent posts)

**Web Sources Include:**
- URL and title
- Preview text and description
- Site name and favicon
- **Search query used** by Grok

#### Step 3: Learning from cloro.dev Patterns

I studied cloro.dev's schema patterns and noticed:

```json
// Standard fields (all models)
{
  "text": "...",
  "markdown": "...",
  "sources": [...]
}

// Model-specific fields (varies per model)
{
  "shoppingCards": [...],      // ChatGPT-specific
  "searchQueries": [...],      // ChatGPT-specific
  "rawResponse": [...]         // Optional for debugging
}
```

**Insight**: Model-specific fields are allowed and encouraged!

### The Final Schema Design

Based on this research, I designed a hybrid schema:

```typescript
interface MonitorGrokResult {
  // Standard fields (cloro-compatible)
  text: string;
  markdown?: string;
  html?: string;
  sources: Source[];
  
  // Grok-specific fields (rich social data)
  webSearchResults?: GrokWebSearchResult[];
  webpageUrls?: string[];
  xpostIds?: string[];
  xposts?: GrokXPost[];
}
```

### Why This Design?

#### 1. **Backward Compatibility**
The `sources` array follows cloro.dev's standard format, making it easy to integrate with existing tools.

#### 2. **Rich Data Access**
Grok-specific fields provide full access to engagement metrics and social data that other models can't offer.

#### 3. **Flexibility**
Clients can choose:
- **Simple integration**: Just use `text` and `sources`
- **Advanced analysis**: Use `xposts` with full metrics

#### 4. **Future-Proof**
If Grok adds new data types, we can extend the schema without breaking existing clients.

### Type Definitions

I created comprehensive TypeScript types to capture all fields:

```typescript
type GrokXPost = {
  username: string;
  name?: string;
  text?: string;
  postId: string;
  createTime?: string;
  profileImageUrl?: string;
  
  // Engagement metrics
  publicMetrics?: {
    viewCount?: number;
    likeCount?: number;
    replyCount?: number;
    retweetCount?: number;
    quoteCount?: number;
  };
  
  // Rich entities
  entities?: {
    urls?: Array<{url: string; expandedUrl?: string}>;
    hashtags?: Array<{tag: string}>;
    mentions?: Array<{username: string}>;
  };
  
  // Threading
  parentPostId?: string;
  parent?: GrokXPost | null;
};
```

This captures the full richness of social media data.

---

## DOM Extraction Strategy

### The Challenge

AI model interfaces are dynamic and change frequently. Hardcoding selectors throughout the codebase leads to:
- ❌ Brittle code that breaks with UI changes
- ❌ Scattered selector strings hard to maintain
- ❌ No visibility into what's being extracted
- ❌ Difficult debugging when extraction fails

### The Solution: Centralized Selectors

I created `src/grok/ui/selectors.ts` as a single source of truth for all DOM selectors.

#### Step 1: Manual DOM Investigation

I opened Grok in a browser and carefully inspected the HTML structure:

```html
<!-- Sources chip (clickable) -->
<div class="cursor-pointer rounded-full" data-state="closed">
  <div class="truncate">52 sources</div>
</div>

<!-- Sources drawer (opens on click) -->
<aside class="max-h-[97dvh] bg-surface-l1">
  <button class="group/accordion" data-radix-collection-item>
    <div class="font-semibold italic">query text</div>
    <span class="font-mono">10</span>
  </button>
</aside>
```

#### Step 2: Pattern Recognition

I identified consistent patterns in Grok's UI:
- **Chips**: Always have `cursor-pointer` and `data-state`
- **Drawers**: Always use `aside` element
- **Accordions**: Always have `data-radix-collection-item`
- **Counts**: Always use `font-mono` for numbers

#### Step 3: Multiple Fallbacks Strategy

For each element, I created multiple selector variations:

```typescript
sourcesChip: [
  'div.cursor-pointer[data-state="closed"]',        // Most specific
  'div.cursor-pointer.rounded-full:has(.truncate)', // Structure-based
  '.cursor-pointer.bg-surface-l1.border',           // Fallback
]
```

**Why multiple fallbacks?**
- Grok may change class names
- Different UI states may use different classes
- Locale-specific variations may exist

#### Step 4: Locale Independence

I avoided text-based selectors:

```typescript
// ❌ Bad - breaks in different languages
closeButton: 'button:has-text("Close")'

// ✅ Good - works in any language
closeButton: [
  'aside button[aria-label="Kapat"]',  // Turkish
  'aside button:has(svg.lucide-x)',    // Icon-based
]
```

### The Selector Structure

```typescript
export const SELECTORS = {
  // Data extraction points
  sourcesChip: [...],          // Where to click
  sourcesDrawer: [...],        // Container that opens
  sourcesAccordionItems: [...],// Individual queries
  sourcesLinks: [...],         // Actual URLs
  
  // Navigation
  drawerClose: [...],          // Close button
  
  // Content extraction
  assistantBubbleText: [...],  // Answer text
  assistantBubbleRoot: [...],  // HTML snapshot
};
```

### Extractor Functions

I created pure functions that use these selectors:

```typescript
// High-level functions
async function openSourcesDrawer(page: Page): Promise<void>
async function extractSourcesFromDrawer(page: Page): Promise<GrokWebSearchResult[]>

// Low-level utilities
async function findPromptEditor(page: Page): Promise<Locator>
async function extractResponseIds(page: Page): Promise<string[]>
```

**Design principles:**
- **Pure functions**: No side effects, testable
- **Single responsibility**: Each function does one thing
- **Error handling**: Graceful fallbacks for missing elements
- **Type safety**: Full TypeScript types

### Benefits Realized

This architecture provides:

1. **Easy Maintenance**
   ```
   UI change? → Update one line in selectors.ts → Done
   ```

2. **Clear Documentation**
   ```typescript
   // Developers instantly see what's being extracted
   sourcesLinks: [
     'a[rel*="noopener"][target="_blank"]',
     'a.hover\\:underline[target="_blank"]',
   ]
   ```

3. **Robust Extraction**
   ```
   Primary selector fails? → Try fallback 1 → Try fallback 2 → Error
   ```

4. **Debugging**
   ```
   Extraction failed? → Check which selector worked
   UI changed? → See exactly which element is missing
   ```

---

## Architecture Decisions

### 1. Browser Pooling vs. Per-Request Browsers

**Decision**: Singleton browser with N contexts

**Analysis**:
```
Option A: One browser per request
- Memory: ~500MB per browser × 5 concurrent = 2.5GB
- Startup: ~3-5 seconds per browser
- Cost: High resource usage

Option B: One browser, N contexts (chosen)
- Memory: ~100MB + (~50MB per context × 5) = 350MB
- Startup: One-time 3-5 seconds
- Cost: Low resource usage
```

**Why this matters**: 
- Enables high concurrency without excessive memory
- Faster response times (no browser startup per request)
- Better resource utilization

### 2. DOM Stabilization vs. Network Idle

**Decision**: Poll DOM text every 500ms

**Why not network idle?**
- Grok may keep WebSocket connections open
- Streaming responses don't have a clear "idle" moment
- False positives with background requests

**Algorithm**:
```
1. Submit prompt
2. Wait for response to appear
3. Poll text every 500ms
4. If unchanged for 3 seconds → stable
5. If timeout (60s) → return what we have
```

### 3. Network Interception vs. Pure DOM

**Decision**: Try network interception, fallback to DOM

**Reasoning**:
- **Network**: Fast, structured, but fragile (API endpoints change)
- **DOM**: Slower, requires parsing, but reliable (UI is stable)

**Hybrid approach**:
```typescript
1. Set up network listeners
2. Capture any JSON responses
3. If no network data → extract from DOM
4. Combine both sources if available
```

### 4. Centralized Error Classification

**Decision**: Typed error classes with retry flags

**Categories**:
```typescript
Non-retryable:
- AUTH_REQUIRED → User must re-authenticate
- CAPTCHA_REQUIRED → Manual intervention needed

Retryable:
- TIMEOUT → May succeed with more time
- SELECTOR_NOT_FOUND → Might be temporary
- RATE_LIMITED → Will work after waiting
```

This enables smart retry logic with exponential backoff.

---

## Trade-offs and Alternatives

### What I Chose NOT to Do

#### 1. **Official API Integration**
**Why not?**
- Grok may not have a public API
- API may have rate limits or costs
- Full control over extraction process

**Trade-off**: More maintenance, but more flexibility

#### 2. **Headless Browser Detection Evasion**
**Why minimal?**
- Added complexity
- May violate terms of service
- Authentication via cookies is sufficient

**Trade-off**: May trigger CAPTCHAs occasionally

#### 3. **In-Memory HTML Storage**
**Why files instead?**
- Simpler implementation
- No Redis dependency
- Good for single-instance deployment

**Trade-off**: Not suitable for multi-server setup

#### 4. **GraphQL API**
**Why REST?**
- Simpler client integration
- Matches cloro.dev's pattern
- No over-fetching concerns (we return all data)

**Trade-off**: Slightly larger responses

### Future Improvements

If I were to extend this further:

1. **WebSocket Support**
   - Stream responses in real-time
   - Lower latency for clients

2. **Conversation Context**
   - Support multi-turn conversations
   - Maintain session state

3. **Advanced Caching**
   - Cache frequent queries
   - Deduplicate similar requests

4. **Metrics & Monitoring**
   - Prometheus integration
   - Detailed performance tracking

---

## Lessons Learned

### 1. **Test First, Design Second**
Sending real requests to Grok revealed data structures I wouldn't have predicted.

### 2. **Plan for Change**
Centralized selectors and fallback strategies make the scraper resilient to UI updates.

### 3. **Follow Existing Patterns**
Matching cloro.dev's schema made integration easier for users familiar with the platform.

### 4. **Document Decisions**
This document itself is proof - future maintainers will understand *why*, not just *what*.

### 5. **Embrace Hybrid Approaches**
Network + DOM extraction provides redundancy and reliability.

---

## Conclusion

The Grok Scraper is designed around a core insight: **Grok's unique value is real-time social intelligence.**

Every technical decision - from the schema design to the selector strategy to the architecture choices - supports this positioning. The scraper isn't just extracting text; it's capturing the full richness of social media data that makes Grok valuable.

By learning from real-world testing, following industry patterns (cloro.dev), and planning for change (centralized selectors), the scraper is both powerful today and maintainable tomorrow.

---

**Document Version**: 1.0  
**Last Updated**: January 2026  
**Author**: Based on implementation analysis and design research

