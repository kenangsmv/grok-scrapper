import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { config } from '../../common/config';
import * as fs from 'fs';
import * as path from 'path';

class Semaphore {
  private permits: number;
  private waiting: (() => void)[] = [];

  constructor(permits: number) {
    this.permits = permits;
  }

  async acquire(): Promise<void> {
    if (this.permits > 0) {
      this.permits--;
      return;
    }

    return new Promise<void>(resolve => {
      this.waiting.push(resolve);
    });
  }

  release(): void {
    if (this.waiting.length > 0) {
      const resolve = this.waiting.shift()!;
      resolve();
    } else {
      this.permits++;
    }
  }
}

export class BrowserPool {
  private static instance: BrowserPool | null = null;
  private browser: Browser | null = null;
  private contexts: BrowserContext[] = [];
  private semaphore: Semaphore;
  private initialized = false;

  private constructor() {
    this.semaphore = new Semaphore(config.concurrency);
  }

  static getInstance(): BrowserPool {
    if (!BrowserPool.instance) {
      BrowserPool.instance = new BrowserPool();
    }
    return BrowserPool.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    console.log('Launching browser...');
    this.browser = await chromium.launch({
      headless: false,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled',
      ],
    });

    // Create context pool
    const storageStatePath = path.resolve(config.grokStorageState);
    const storageStateExists = fs.existsSync(storageStatePath);

    if (!storageStateExists) {
      console.warn(
        `Warning: storageState.json not found at ${storageStatePath}. ` +
        `Authentication may be required. Run 'yarn auth' to generate it.`
      );
    }

    const contextOptions = storageStateExists
      ? { storageState: storageStatePath }
      : {};

    console.log(`Creating ${config.concurrency} browser contexts...`);
    for (let i = 0; i < config.concurrency; i++) {
      const context = await this.browser.newContext({
        ...contextOptions,
        viewport: { width: 1920, height: 1080 },
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
          '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      });
      this.contexts.push(context);
    }

    this.initialized = true;
    console.log('Browser pool initialized');
  }

  async acquirePage(): Promise<{ page: Page; release: () => void }> {
    await this.initialize();

    await this.semaphore.acquire();

    const contextIndex = Math.floor(Math.random() * this.contexts.length);
    const context = this.contexts[contextIndex];

    const page = await context.newPage();

    const release = async () => {
      try {
        await page.close();
      } catch (error) {
        console.error('Error closing page:', error);
      }
      this.semaphore.release();
    };

    return { page, release };
  }

  async close(): Promise<void> {
    if (!this.initialized) return;

    console.log('Closing browser pool...');

    for (const context of this.contexts) {
      try {
        await context.close();
      } catch (error) {
        console.error('Error closing context:', error);
      }
    }

    if (this.browser) {
      try {
        await this.browser.close();
      } catch (error) {
        console.error('Error closing browser:', error);
      }
    }

    this.contexts = [];
    this.browser = null;
    this.initialized = false;

    console.log('Browser pool closed');
  }
}

// Singleton instance
export const browserPool = BrowserPool.getInstance();

// Graceful shutdown
process.on('SIGTERM', async () => {
  await browserPool.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  await browserPool.close();
  process.exit(0);
});

