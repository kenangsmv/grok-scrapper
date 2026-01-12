import { Page } from 'playwright';
import { IGrokRunner, GrokRawResult } from '../types';
import { MonitorGrokRequest } from '../../common/schema';
import { browserPool } from './browserPool';
import { config } from '../../common/config';
import { withRetry } from '../../common/retry';
import {
  AuthRequiredError,
  CaptchaRequiredError,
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

    console.log(`Navigating to ${config.grokUrl}...`);
    await page.goto(config.grokUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

    await this.checkForBlockers(page);

    await page.waitForSelector(SELECTORS.promptEditor[0], { timeout: 10000 }).catch(() => {
    });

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
  }

  private async checkForBlockers(page: Page): Promise<void> {
    const loginButton = page.locator(SELECTORS.loginButton);
    if (await loginButton.count() > 0) {
      throw new AuthRequiredError();
    }

    const captchaFrame = page.locator(SELECTORS.captchaFrame);
    if (await captchaFrame.count() > 0) {
      throw new CaptchaRequiredError();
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

