import { Page, Locator } from 'playwright';
import { SELECTORS } from './selectors';
import { SelectorNotFoundError } from '../../common/errors';
import { GrokXPost, GrokWebSearchResult } from '../../common/schema';

export function normalizeText(text: string): string {
  return text
    .trim()
    .replace(/[^\S\n]+/g, ' ') 
    .replace(/\n{3,}/g, '\n\n'); 
}
export async function findPromptEditor(page: Page): Promise<Locator> {
  for (const selector of SELECTORS.promptEditor) {
    const locator = page.locator(selector).first();
    if (await locator.count() > 0 && await locator.isVisible()) {
      return locator;
    }
  }
  throw new SelectorNotFoundError('Prompt editor');
}

export async function fillPromptEditor(page: Page, prompt: string): Promise<void> {
  const editor = await findPromptEditor(page);

  await editor.click();
  await page.waitForTimeout(500);

  try {
    await editor.fill(prompt);
  } catch {
  
    await editor.evaluate((el, text) => {
      const element = el as HTMLElement;
      element.textContent = text;
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('keydown', { bubbles: true }));
    }, prompt);
  }

  await page.waitForTimeout(500);
  const content = await editor.textContent();
  if (!content || !content.includes(prompt.substring(0, 20))) {
    throw new Error('Failed to enter prompt into editor');
  }
}

export async function submitPrompt(page: Page): Promise<void> {
  const editor = await findPromptEditor(page);
  await editor.press('Enter');
  await page.waitForTimeout(1000); 
}

export async function extractResponseIds(page: Page): Promise<string[]> {
  const items = page.locator(SELECTORS.responseItems);
  const count = await items.count();
  const ids: string[] = [];

  for (let i = 0; i < count; i++) {
    const id = await items.nth(i).getAttribute('id');
    if (id) ids.push(id);
  }

  return ids;
}

export async function extractLastAssistantTextFromDom(page: Page): Promise<string | null> {
  for (const selector of SELECTORS.assistantBubbleText) {
    const locator = page.locator(selector).last();
    if (await locator.count() > 0) {
      const text = await locator.textContent();
      return text ? normalizeText(text) : null;
    }
  }
  return null;
}
export async function extractAssistantHtmlSnapshot(page: Page): Promise<string | null> {
  for (const selector of SELECTORS.assistantBubbleRoot) {
    const locator = page.locator(selector).last();
    if (await locator.count() > 0) {
      const html = await locator.evaluate(el => el.outerHTML);
      return truncateHtml(html, 1.5 * 1024 * 1024);
    }
  }

  const container = page.locator(SELECTORS.conversationContainer);
  if (await container.count() > 0) {
    const html = await container.evaluate(el => el.outerHTML);
    return truncateHtml(html, 1.5 * 1024 * 1024);
  }

  return null;
}

function truncateHtml(html: string, maxBytes: number): string {
  if (html.length <= maxBytes) return html;

  const truncated = html.substring(0, maxBytes);
  return truncated + '\n<!-- [TRUNCATED] -->';
}

export async function extractChipCounts(page: Page): Promise<{
  xPostsCount?: number;
  webPagesCount?: number;
}> {
  const result: { xPostsCount?: number; webPagesCount?: number } = {};

  try {
    const chips = page.locator(SELECTORS.searchResultChips);
    const count = await chips.count();

    for (let i = 0; i < Math.min(count, 2); i++) {
      const text = await chips.nth(i).textContent();
      if (!text) continue;

      const match = text.match(/(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (i === 0) result.xPostsCount = num;
        if (i === 1) result.webPagesCount = num;
      }
    }
  } catch (error) {
  }

  return result;
}

export async function openXPostsDrawer(page: Page): Promise<void> {
  const chip = page.locator(SELECTORS.xPostsChip);
  if (await chip.count() === 0) {
    throw new Error('X Posts chip not found');
  }

  await chip.click();
  await page.waitForTimeout(1000);


  for (const selector of SELECTORS.postsDrawer) {
    const drawer = page.locator(selector);
    if (await drawer.count() > 0) {
      return;
    }
  }

  throw new Error('Posts drawer did not open');
}


export async function extractXPostsFromDrawer(page: Page): Promise<GrokXPost[]> {
  const posts: GrokXPost[] = [];
  const items = page.locator(SELECTORS.postItems);
  const count = await items.count();

  for (let i = 0; i < count; i++) {
    const item = items.nth(i);
    const href = await item.getAttribute('href');
    if (!href) continue;

    const match = href.match(/\/status\/(\d+)/);
    if (!match) continue;
    const postId = match[1];

    const username = await item.locator('span.text-secondary.truncate').first().textContent();
    const name = await item.locator('span.text-primary.truncate.font-semibold').first().textContent();
    const text = await item.locator('p.text-primary.line-clamp-3').first().textContent();
    const profileImageUrl = await item.locator('img.rounded-full').first().getAttribute('src');

    posts.push({
      postId,
      username: username ? username.replace('@', '').trim() : '',
      name: name?.trim() || undefined,
      text: text ? normalizeText(text) : undefined,
      profileImageUrl: profileImageUrl || undefined,
    });
  }

  return posts;
}

export async function openWebPagesDrawer(page: Page): Promise<void> {
  const chip = page.locator(SELECTORS.webPagesChip);
  if (await chip.count() === 0) {
    throw new Error('Web Pages chip not found');
  }

  await chip.click();
  await page.waitForTimeout(1000);

  for (const selector of SELECTORS.webpagesDrawer) {
    const drawer = page.locator(selector);
    if (await drawer.count() > 0) {
      return;
    }
  }

  throw new Error('Webpages drawer did not open');
}

export async function extractWebSearchResultsFromDrawer(page: Page): Promise<GrokWebSearchResult[]> {
  const results: GrokWebSearchResult[] = [];
  const items = page.locator(SELECTORS.webpageItems);
  const count = await items.count();

  for (let i = 0; i < count; i++) {
    const item = items.nth(i);
    const url = await item.getAttribute('href');
    if (!url) continue;

    const title = await item.locator('span.font-semibold.text-sm').first().textContent();
    const preview = await item.locator('p.text-sm.line-clamp-3').first().textContent();
    const siteName = await item.locator('span.text-xs.text-secondary').first().textContent();
    const favicon = await item.locator('img.size-\\[16px\\]').first().getAttribute('src');

    results.push({
      url,
      title: title?.trim() || undefined,
      preview: preview ? normalizeText(preview) : undefined,
      siteName: siteName?.trim() || undefined,
      favicon: favicon || undefined,
    });
  }

  return results;
}

export async function openSourcesDrawer(page: Page): Promise<void> {
  const sourcesChipSelectors = Array.isArray(SELECTORS.sourcesChip) 
    ? SELECTORS.sourcesChip 
    : [SELECTORS.sourcesChip];
    
  for (const selector of sourcesChipSelectors) {
    const chip = page.locator(selector).first();
    if (await chip.count() > 0) {
      await chip.click();
      await page.waitForTimeout(1500);
      
      const sourcesDrawerSelectors = Array.isArray(SELECTORS.sourcesDrawer) 
        ? SELECTORS.sourcesDrawer 
        : [SELECTORS.sourcesDrawer];
        
      for (const drawerSelector of sourcesDrawerSelectors) {
        const drawer = page.locator(drawerSelector);
        if (await drawer.count() > 0) {
          return;
        }
      }
    }
  }
  
  throw new Error('Sources chip not found or drawer did not open');
}

export async function extractSourcesFromDrawer(page: Page): Promise<GrokWebSearchResult[]> {
  const results: GrokWebSearchResult[] = [];
  
  try {
    const browsedUrlLink = page.locator(SELECTORS.browsedUrlLink);
    if (await browsedUrlLink.count() > 0) {
      const url = await browsedUrlLink.first().getAttribute('href');
      const text = await browsedUrlLink.first().textContent();
      if (url) {
        results.push({
          url,
          title: text?.trim() || url,
        });
      }
    }
    
    const accordionSelectors = Array.isArray(SELECTORS.sourcesAccordionItems) 
      ? SELECTORS.sourcesAccordionItems 
      : [SELECTORS.sourcesAccordionItems];
      
    for (const selector of accordionSelectors) {
      const accordionButtons = page.locator(selector);
      const count = await accordionButtons.count();
      
      if (count === 0) continue;
      
      console.log(`   Found ${count} search query accordions`);
      
      for (let i = 0; i < Math.min(count, 10); i++) { 
        try {
          const button = accordionButtons.nth(i);
          
          const queryText = await button.locator(SELECTORS.sourcesQueryText).first().textContent();
          const countBadge = await button.locator(SELECTORS.sourcesCountBadge).first().textContent();
          
          
          await button.click();
          await page.waitForTimeout(1000);
          
          const sourcesLinksSelectors = Array.isArray(SELECTORS.sourcesLinks) 
            ? SELECTORS.sourcesLinks 
            : [SELECTORS.sourcesLinks];
          
          let linksFound = false;
          for (const linkSelector of sourcesLinksSelectors) {
            const linksInAccordion = page.locator(linkSelector);
            const linkCount = await linksInAccordion.count();
            
            if (linkCount > 0) {
              linksFound = true;
              for (let j = 0; j < linkCount; j++) {
                try {
                  const link = linksInAccordion.nth(j);
                  const url = await link.getAttribute('href');
                  if (!url || results.some(r => r.url === url)) continue; 
                  
                  const linkText = await link.textContent();
                  
                  results.push({
                    url,
                    title: linkText?.trim() || url,
                    searchEngineText: queryText?.trim(),
                  });
                } catch (e) {
                }
              }
              break; 
            }
          }
          
          if (!linksFound) {
          }
          
          await button.click();
          await page.waitForTimeout(500);
        } catch (error) {
        }
      }
      
      break; 
    }
    
  } catch (error) {
  }
  
  return results;
}

export async function extractSourcesChipCount(page: Page): Promise<number | undefined> {
  const sourcesChipSelectors = Array.isArray(SELECTORS.sourcesChip) 
    ? SELECTORS.sourcesChip 
    : [SELECTORS.sourcesChip];
    
  for (const selector of sourcesChipSelectors) {
    const chip = page.locator(selector).first();
    if (await chip.count() > 0) {
      const text = await chip.locator('.truncate').textContent();
      if (text) {
        const match = text.match(/(\d+)/);
        if (match) {
          return parseInt(match[1], 10);
        }
      }
    }
  }
  return undefined;
}

