/**
 * Manual Cookie to StorageState Converter
 * 
 * How to use:
 * 1. Log into grok.com in your regular browser
 * 2. Open DevTools (F12) → Application → Cookies
 * 3. Copy cookies manually into the array below
 * 4. Run: node manual-auth-helper.js > storageState.json
 */

// PASTE YOUR COOKIES HERE
// Copy each cookie from DevTools and fill in the fields below
const cookies = [
  // Example - replace these with your actual cookies from DevTools
  {
    name: 'auth_token',
    value: 'PASTE_AUTH_TOKEN_VALUE_HERE',
    domain: '.x.com',
    path: '/',
    expires: -1,
    httpOnly: true,
    secure: true,
    sameSite: 'None'
  },
  {
    name: 'ct0',
    value: 'PASTE_CT0_VALUE_HERE',
    domain: '.x.com',
    path: '/',
    expires: -1,
    httpOnly: false,
    secure: true,
    sameSite: 'Lax'
  },
  {
    name: 'twid',
    value: 'PASTE_TWID_VALUE_HERE',
    domain: '.x.com',
    path: '/',
    expires: -1,
    httpOnly: false,
    secure: true,
    sameSite: 'None'
  },
  // Add more cookies from your browser here
  // Common ones: kdt, guest_id, personalization_id, etc.
];

// Convert to Playwright storageState format
const storageState = {
  cookies: cookies.filter(c => c.value !== 'PASTE_AUTH_TOKEN_VALUE_HERE'), // Remove examples
  origins: []
};

// Output the JSON
console.log(JSON.stringify(storageState, null, 2));

// Instructions
if (cookies.every(c => c.value.startsWith('PASTE_'))) {
  console.error('\n⚠️  ERROR: You need to replace the example values with real cookies!');
  console.error('\nSteps:');
  console.error('1. Open https://grok.com in Chrome/Edge');
  console.error('2. Press F12 → Application tab → Cookies → https://x.com');
  console.error('3. Copy the values for: auth_token, ct0, twid');
  console.error('4. Paste them into this file (manual-auth-helper.js)');
  console.error('5. Run: node manual-auth-helper.js > storageState.json\n');
  process.exit(1);
}

