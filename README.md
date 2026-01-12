# Grok Scraper

A production-ready scraper for Grok (grok.com) built with Playwright, designed specifically for **real-time social trends and public sentiment monitoring**. Extract AI-generated responses along with X (Twitter) posts, web sources, and engagement metrics in structured JSON format.

## Why Grok?

After analyzing [cloro.dev's available endpoints](https://docs.cloro.dev/introduction/introduction#available-endpoints), I discovered that different AI models excel in different domains. **Grok stands out for real-time social trends and public sentiment** - areas where other AI models may lack direct access to fresh social media data.

### Grok's unique strengths

- **Real-time social trends**: Direct access to X (Twitter) posts and conversations
- **Public sentiment analysis**: Track what people are saying about topics right now
- **Breaking news monitoring**: Fresh information from social media feeds
- **Community reactions**: Gauge real-time public opinion and viral trends

This makes Grok ideal for brand monitoring, sentiment analysis, trend tracking, and understanding real-time public discourse.

## How it works

The Grok scraper handles browser automation, dynamic content extraction, and delivers results in structured JSON format. You provide your prompt and optional parameters to receive comprehensive data including X posts with engagement metrics.

### Request sample (cURL)

```bash
curl -X POST http://localhost:3000/v1/monitor/grok \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "What is the public sentiment about Brand X after their new update?",
    "country": "US",
    "include": {
      "markdown": true,
      "html": true
    }
  }'
```

### Request sample (Python)

```python
import requests
import json

payload = {
    'prompt': 'What is the public sentiment about Brand X after their new update?',
    'country': 'US',
    'include': {
        'markdown': True,
        'html': True
    }
}

response = requests.post(
    'http://localhost:3000/v1/monitor/grok',
    json=payload
)

print(json.dumps(response.json(), indent=2))
```

### Request sample (Node.js)

```javascript
const axios = require('axios');

const payload = {
  prompt: 'What is the public sentiment about Brand X after their new update?',
  country: 'US',
  include: {
    markdown: true,
    html: true
  }
};

axios.post('http://localhost:3000/v1/monitor/grok', payload)
  .then(response => console.log(response.data))
  .catch(error => console.error('Error:', error));
```

**Note:** Responses typically take 15-30 seconds depending on query complexity. Set appropriate timeouts (60-120s recommended).

### Request parameters

| Parameter | Description | Default |
|-----------|-------------|---------|
| `prompt`* | Your question to send to Grok (1-10,000 characters) | – |
| `country` | Optional country code for localized results (e.g., `US`, `GB`) | `US` |
| `include.markdown` | Include response in Markdown format | `false` |
| `include.html` | Include raw HTML snapshot of response | `false` |

\* Mandatory parameters

## Response structure

The Grok Scraper returns structured JSON with Grok's answer plus rich metadata including X posts and web sources.

### Response sample

```json
{
  "success": true,
  "result": {
    "text": "Based on recent social media discussions about Brand X's new update...",
    "markdown": "Based on recent social media discussions about Brand X's new update...",
    "html": "<div class=\"message-bubble\">...</div>",
    "sources": [
      {
        "position": 1,
        "url": "https://example.com/article",
        "label": "Tech News",
        "description": "Brand X releases major update..."
      }
    ],
    "webSearchResults": [
      {
        "url": "https://techcrunch.com/brand-x-update",
        "title": "Brand X Launches New Features",
        "preview": "The company announced several new features...",
        "siteName": "TechCrunch",
        "searchEngineText": "Brand X update 2026"
      }
    ],
    "webpageUrls": ["https://techcrunch.com/brand-x-update"],
    "xpostIds": ["1234567890"],
    "xposts": [
      {
        "username": "techuser123",
        "name": "Tech User",
        "text": "Just tried Brand X's new update. Thoughts: ...",
        "postId": "1234567890",
        "createTime": "2026-01-12T10:30:00Z",
        "profileImageUrl": "https://pbs.twimg.com/profile_images/...",
        "publicMetrics": {
          "viewCount": 15000,
          "likeCount": 342,
          "replyCount": 28,
          "retweetCount": 89,
          "quoteCount": 12
        },
        "entities": {
          "hashtags": [
            { "tag": "BrandX" },
            { "tag": "TechUpdate" }
          ],
          "urls": [
            {
              "url": "https://t.co/abc123",
              "expandedUrl": "https://brandx.com/update"
            }
          ]
        }
      }
    ]
  }
}
```

### Response fields explained

**Standard fields:**
- `text` - Grok's answer as plain text
- `markdown` - Markdown-formatted response (when requested)
- `html` - Raw HTML snapshot (when requested)
- `sources` - Normalized source array (cloro-compatible format)

**Grok-specific fields:**

🐦 **`xposts`** - Full X post objects with engagement metrics:
- User information (username, name, profile image)
- Post content and timestamp
- **Public metrics**: views, likes, retweets, replies, quotes
- **Entities**: hashtags, URLs, mentions
- Thread information (parent posts)

📄 **`webSearchResults`** - Web sources with metadata:
- URL, title, preview text
- Site name and favicon
- Search query Grok used

🔗 **Quick access arrays**:
- `webpageUrls` - All web URLs
- `xpostIds` - All post IDs

## Design approach

### Schema design: Learning from real responses

I tested Grok extensively and discovered it returns rich data beyond just text answers - **posts, web pages, and sources**. Following cloro.dev's pattern of allowing model-specific fields, I extended the standard schema:

```typescript
// Standard fields (cloro-compatible)
text, markdown, html, sources

// Grok-specific additions
webSearchResults  // Rich web data
xposts           // Full post objects with metrics
webpageUrls      // Quick URL access
xpostIds         // Quick post ID access
```

This provides **flexibility** - you get both standardized data (for compatibility) and Grok's rich native data (for advanced analysis).

### DOM-based extraction strategy

Instead of hardcoding selectors throughout the codebase, I created a **centralized selector configuration** (`src/grok/ui/selectors.ts`):

**The process:**
1. Manually inspected Grok's web UI to understand data locations
2. Identified consistent CSS patterns and DOM structures
3. Created selector mappings with multiple fallbacks
4. Made selectors locale-independent (structure-based, not text-based)

**Benefits:**
- ✅ **Easy maintenance** - UI changes need updates in one file only
- ✅ **Robust extraction** - Multiple fallback selectors increase reliability
- ✅ **Clear documentation** - Developers see exactly what's being scraped

## Practical use cases

1. **Brand monitoring**: Track mentions with engagement metrics (`publicMetrics`)
2. **Sentiment analysis**: Analyze post text and reactions to gauge opinion
3. **Trend detection**: Monitor hashtags and viral content
4. **Competitive intelligence**: See how competitors are discussed in real-time
5. **Crisis management**: Track breaking news and public reactions
6. **Influencer research**: Identify key voices and their reach

## Installation & Setup

### Prerequisites

- Node.js 18 or higher
- Yarn package manager
- Valid Grok account

### Quick start

1. **Install dependencies:**
```bash
yarn install
npx playwright install chromium
```

2. **Authenticate with Grok:**
```bash
yarn auth
```
This opens a browser - log in to Grok, then press Enter. Your session is saved to `storageState.json`.

3. **Start the server:**
```bash
yarn dev
```

Server runs on `http://localhost:3000`

### Configuration

Optional `.env` file:
```env
PORT=3000
GROK_URL=https://grok.com
CONCURRENCY=5
TIMEOUT_MS=60000
```

## Project structure

```
grok-scraper/
├── src/
│   ├── common/         # Config, errors, retry logic, schema
│   ├── grok/          # Domain logic and UI extraction
│   │   └── ui/        # Browser automation, selectors, extractors
│   └── server/        # Express API
├── scripts/           # Auth and load testing
└── storage/           # Runtime HTML snapshots
```

## Architecture

```
Request → Express → GrokClient → GrokUiRunner → BrowserPool → Playwright
                                      ↓
                              DOM Extractors (selectors.ts)
                                      ↓
                         Structured JSON Response
```

**Key components:**
- **BrowserPool**: Singleton pool manager with semaphore-based concurrency
- **Selectors**: Centralized UI selector definitions with fallbacks
- **Extractors**: Pure functions for DOM → data transformation
- **Retry Logic**: Exponential backoff with jitter

## Performance

- **Throughput**: ~60-100 requests/minute (5 concurrent contexts)
- **Latency**: P50: 8-15s, P95: 20-30s
- **Memory**: ~500-800MB under load
- **Success rate**: >95% under normal conditions

## Load testing

```bash
yarn loadtest
```

Runs 1000 requests and generates `loadtest-result.json` with metrics.

## FAQ

### How does authentication work?

Run `yarn auth` to capture your Grok login session. The scraper reuses this authentication via `storageState.json`.

### What if Grok's UI changes?

Update selectors in `src/grok/ui/selectors.ts`. Each selector has multiple fallbacks for resilience.

### Can I use this in production?

Yes, but consider:
- Rate limiting per client
- Rotating authentication tokens
- Monitoring and alerts
- Structured logging

### Why not use Grok's API?

Grok may not have a public API, or it may have limitations. This scraper provides:
- Full control over data extraction
- Access to UI-only features
- Custom retry and error handling

## Troubleshooting

| Error | Solution |
|-------|----------|
| `AUTH_REQUIRED` | Run `yarn auth` to regenerate session |
| `SELECTOR_NOT_FOUND` | Update selectors in `selectors.ts` |
| `CAPTCHA_REQUIRED` | Reduce concurrency, regenerate auth |
| `TIMEOUT` | Increase `TIMEOUT_MS` in `.env` |

## API endpoints

### POST /v1/monitor/grok
Query Grok and get structured response

### GET /health
Health check endpoint

## Contributing

To extend the scraper:
1. Add new selectors to `src/grok/ui/selectors.ts`
2. Create extractors in `src/grok/ui/extractors.ts`
3. Test thoroughly with various prompts

## License

MIT License

---

**Note**: This scraper is for educational and research purposes. Respect Grok's terms of service and rate limits.

Built for developers who need reliable, structured access to Grok's real-time social intelligence.
