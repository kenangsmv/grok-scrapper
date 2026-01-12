import { chromium } from 'playwright';
import * as path from 'path';
import * as readline from 'readline';

async function saveStorageState(): Promise<void> {
  const outputPath = path.resolve('./storageState.json');

  const browser = await chromium.launch({
    headless: false,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
      '--disable-dev-shm-usage',
      '--disable-web-security',
      '--disable-features=IsolateOrigins,site-per-process',
    ],
    channel: 'chrome', 
  });

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    locale: 'en-US',
    timezoneId: 'America/New_York',
    permissions: ['geolocation', 'notifications'],
    extraHTTPHeaders: {
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Sec-Fetch-Site': 'none',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-User': '?1',
      'Sec-Fetch-Dest': 'document',
    },
  });

  const page = await context.newPage();

  
  await page.addInitScript(`
    // Remove webdriver flag
    Object.defineProperty(navigator, 'webdriver', {
      get: () => false,
    });

    // Mock chrome object
    window.chrome = {
      runtime: {},
    };

    // Mock permissions
    const originalQuery = window.navigator.permissions.query;
    window.navigator.permissions.query = (parameters) =>
      parameters.name === 'notifications'
        ? Promise.resolve({ state: Notification.permission })
        : originalQuery(parameters);
  `);

  await page.goto('https://grok.com', { 
    waitUntil: 'domcontentloaded',
    timeout: 60000 
  });
  
  await page.waitForTimeout(2000);

  console.log('\n╔═══════════════════════════════════════════════════╗');
  console.log('║   PLEASE LOG IN MANUALLY IN THE BROWSER WINDOW   ║');
  console.log('╚═══════════════════════════════════════════════════╝\n');
  console.log('Steps:');
  console.log('1. Complete the login process (you may be redirected to x.com)');
  console.log('2. Make sure you are logged into Grok successfully');
  console.log('3. Return to this terminal and press ENTER when done\n');

  await new Promise<void>(resolve => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question('Press ENTER when you have logged in successfully: ', () => {
      rl.close();
      resolve();
    });
  });

  console.log('\nSaving storage state...');
  await context.storageState({ path: outputPath });

  console.log(`✓ Storage state saved to: ${outputPath}`);

  await browser.close();

  console.log('\n╔═══════════════════════════════════════════════════╗');
  console.log('║   Authentication setup complete!                  ║');
  console.log('╚═══════════════════════════════════════════════════╝\n');
  console.log('You can now run the server with: yarn dev\n');
}

saveStorageState().catch(error => {
  console.error('Error saving storage state:', error);
  process.exit(1);
});

