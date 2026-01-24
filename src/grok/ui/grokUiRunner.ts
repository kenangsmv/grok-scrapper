import { Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';
import { IGrokRunner, GrokRawResult } from '../types';
import { MonitorGrokRequest } from '../../common/schema';
import { browserPool } from './browserPool';
import { config } from '../../common/config';
import { withRetry } from '../../common/retry';
import {
  AuthRequiredError,
  CaptchaRequiredError,
  RateLimitedError,
  SelectorNotFoundError,
  TimeoutError,
} from '../../common/errors';
import {
  fillPromptEditor,
  submitPrompt,
  extractResponseIds,
  extractLastAssistantTextFromDom,
  extractAssistantHtmlSnapshot,
  openXPostsDrawer,
  extractXPostsFromDrawer,
  openWebPagesDrawer,
  extractWebSearchResultsFromDrawer,
  extractChipCounts,
  openSourcesDrawer,
  extractSourcesFromDrawer,
  extractSourcesChipCount,
} from './extractors';
import { SELECTORS } from './selectors';

const MAX_DIAGNOSTIC_ARTIFACTS = parseInt(
  process.env.DIAGNOSTIC_ARTIFACTS_MAX || '5',
  10
);
let diagnosticsCount = 0;

export class GrokUiRunner implements IGrokRunner {
  async query(request: MonitorGrokRequest): Promise<GrokRawResult> {
    return withRetry(async () => {
      const { page, release } = await browserPool.acquirePage();

      try {
        return await this.executeQuery(page, request);
      } finally {
        await release();
      }
    });
  }

  private async executeQuery(
    page: Page,
    request: MonitorGrokRequest
  ): Promise<GrokRawResult> {
    try {
      console.log(`Navigating to ${config.grokUrl}...`);
      await page.goto(config.grokUrl, { waitUntil: 'networkidle', timeout: 30000 });

      await this.checkForBlockers(page);
      await this.waitForPromptForm(page);

      const initialResponseIds = await extractResponseIds(page);

      console.log('Submitting prompt...');
      await fillPromptEditor(page, request.prompt);
      await submitPrompt(page);

      await this.waitForNewResponse(page, initialResponseIds);

      console.log('Waiting for answer to stabilize...');
      const text = await this.waitForStableAnswer(page);

      const result: GrokRawResult = {
        text,
      };

      if (request.include?.markdown) {
        result.markdown = text;
      }

      if (request.include?.html) {
        console.log('📸 Extracting HTML snapshot...');
        const html = await extractAssistantHtmlSnapshot(page);
        if (html) {
          result.html = html;
          console.log(`   ✅ HTML snapshot captured (${html.length} chars)`);
        }
      }

      console.log('🔍 Extracting sources from DOM...');
      
      try {
        await page.waitForTimeout(2000);
        
        let extractedSources = false;
        
        try {
          const sourcesChipCount = await extractSourcesChipCount(page);
          if (sourcesChipCount) {
            
            await openSourcesDrawer(page);
            await page.waitForTimeout(1500);
            
            const sources = await extractSourcesFromDrawer(page);
            if (sources.length > 0) {
              result.webSearchResults = sources;
              result.webpageUrls = sources.map(r => r.url);
              extractedSources = true;
            }
            
            const drawerCloseSelectors = Array.isArray(SELECTORS.drawerClose) 
              ? SELECTORS.drawerClose 
              : [SELECTORS.drawerClose];
            for (const selector of drawerCloseSelectors) {
              const closeButton = page.locator(selector);
              if (await closeButton.count() > 0) {
                await closeButton.first().click();
                await page.waitForTimeout(500);
                break;
              }
            }
          }
        } catch (error) {
        }
        
        if (!extractedSources) {
          const searchResultsContainer = page.locator(SELECTORS.searchResultsContainer);
          const hasSearchResults = await searchResultsContainer.count() > 0;
          
          if (hasSearchResults) {
 
            try {
              const xPostsChip = page.locator(SELECTORS.xPostsChip);
              if (await xPostsChip.count() > 0) {
                await openXPostsDrawer(page);
                await page.waitForTimeout(1500);
                
                const xposts = await extractXPostsFromDrawer(page);
                if (xposts.length > 0) {
                  result.xposts = xposts;
                  result.xpostIds = xposts.map(p => p.postId);
            
                }
    
                const drawerCloseSelectors2 = Array.isArray(SELECTORS.drawerClose) 
                  ? SELECTORS.drawerClose 
                  : [SELECTORS.drawerClose];
                for (const selector of drawerCloseSelectors2) {
                  const closeButton = page.locator(selector);
                  if (await closeButton.count() > 0) {
                    await closeButton.first().click();
                    await page.waitForTimeout(500);
                    break;
                  }
                }
              }
            } catch (error) {
            }
            
            try {
              const webPagesChip = page.locator(SELECTORS.webPagesChip);
              if (await webPagesChip.count() > 0) {
                await openWebPagesDrawer(page);
                await page.waitForTimeout(1500);
                
                const webResults = await extractWebSearchResultsFromDrawer(page);
                if (webResults.length > 0) {
                  result.webSearchResults = webResults;
                  result.webpageUrls = webResults.map(r => r.url);
                }
                
                const drawerCloseSelectors = Array.isArray(SELECTORS.drawerClose) 
                  ? SELECTORS.drawerClose 
                  : [SELECTORS.drawerClose];
                for (const selector of drawerCloseSelectors) {
                  const closeButton = page.locator(selector);
                  if (await closeButton.count() > 0) {
                    await closeButton.first().click();
                    await page.waitForTimeout(500);
                    break;
                  }
                }
              }
            } catch (error) {
            }
          } else {
          }
        }
      } catch (error) {
      }

      return result;
    } catch (error) {
      await this.captureDiagnostics(page, request.prompt, error);
      throw error;
    }
  }

  private async waitForPromptForm(page: Page): Promise<void> {
    const waitTimeoutMs = parseInt(process.env.PROMPT_FORM_WAIT_MS || '10000', 10);
    const waitSelector = SELECTORS.promptForm.join(', ');
    try {
      await page.waitForSelector(waitSelector, { timeout: waitTimeoutMs });
    } catch {
      throw new SelectorNotFoundError('Prompt form');
    }
  }

  private async checkForBlockers(page: Page): Promise<void> {

    const captchaFrame = page.locator(SELECTORS.captchaFrame);
    if (await captchaFrame.count() > 0) {
      throw new CaptchaRequiredError();
    }

    const url = page.url();
    if (url.includes('login') || url.includes('auth')) {
      throw new AuthRequiredError();
    }

    const rateLimitMessages = [
      "You've reached your limit",
      'come back later',
      "We're busy",
      'rate limit',
      'limit reached',
    ];

    for (const message of rateLimitMessages) {
      const locator = page.locator(`text=${message}`);
      if (await locator.count() > 0) {
        throw new RateLimitedError(`Rate limited: ${message}`);
      }
    }
  }

  private async captureDiagnostics(
    page: Page,
    prompt: string | undefined,
    error: unknown
  ): Promise<void> {
    if (diagnosticsCount >= MAX_DIAGNOSTIC_ARTIFACTS) return;
    diagnosticsCount += 1;

    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const safePrompt = (prompt || 'no-prompt')
        .replace(/[^a-zA-Z0-9-_]+/g, '-')
        .slice(0, 60);
      const safeError =
        error instanceof Error ? error.name : 'UnknownError';
      const baseName = `${timestamp}-${safeError}-${safePrompt}`;
      const outputDir = path.resolve('./debug');

      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      const screenshotPath = path.join(outputDir, `${baseName}.png`);
      const htmlPath = path.join(outputDir, `${baseName}.html`);
      const metaPath = path.join(outputDir, `${baseName}.json`);

      await page.screenshot({ path: screenshotPath, fullPage: true }).catch(() => {
      });
      const html = await page.content();
      fs.writeFileSync(htmlPath, html, 'utf8');
      fs.writeFileSync(
        metaPath,
        JSON.stringify(
          {
            url: page.url(),
            title: await page.title(),
            prompt,
            error: error instanceof Error ? error.message : String(error),
          },
          null,
          2
        ),
        'utf8'
      );

      console.log(`📸 Diagnostics saved: ${screenshotPath}`);
    } catch {
      // Best-effort diagnostics only.
    }
  }

  private async waitForNewResponse(
    page: Page,
    initialResponseIds: string[]
  ): Promise<void> {
    const startTime = Date.now();

    while (Date.now() - startTime < config.timeoutMs) {
      const currentResponseIds = await extractResponseIds(page);

      const newIds = currentResponseIds.filter(
        id => !initialResponseIds.includes(id)
      );

      if (newIds.length > 0) {
        console.log('New response detected');
        return;
      }

      await page.waitForTimeout(500);
    }

    throw new TimeoutError('No new response appeared');
  }

  private async waitForStableAnswer(page: Page): Promise<string> {
    const startTime = Date.now();
    let lastText = '';
    let stableCounter = 0;

    while (Date.now() - startTime < config.timeoutMs) {
      const currentText = await extractLastAssistantTextFromDom(page);

      if (!currentText) {
        await page.waitForTimeout(500);
        continue;
      }

      if (currentText === lastText) {
        stableCounter += 500;
        if (stableCounter >= config.stableMs) {
          console.log('Answer stabilized');
          return currentText;
        }
      } else {
        stableCounter = 0;
        lastText = currentText;
      }

      await page.waitForTimeout(500);
    }

    if (lastText) {
      return lastText;
    }

    throw new TimeoutError('Answer did not stabilize');
  }
}

