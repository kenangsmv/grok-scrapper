import * as http from 'http';
import * as fs from 'fs';

interface PromptData {
  id: number;
  category: string;
  complexity: string;
  text: string;
  wordCount: number;
}

interface CategoryStats {
  count: number;
  successCount: number;
  errorCount: number;
  successRate: number;
  avgLatencyMs: number;
}

interface LoadTestResult {
  totalRequests: number;
  successCount: number;
  errorCount: number;
  successRate: number;
  avgLatencyMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  minLatencyMs: number;
  maxLatencyMs: number;
  errors: { [code: string]: number };
  categoryStats?: { [category: string]: CategoryStats };
  failedPrompts?: Array<{
    id: number;
    category: string;
    complexity: string;
    text: string;
    errorCode: string;
    errorMessage: string;
    latencyMs: number;
  }>;
  startTime: string;
  endTime: string;
  durationMs: number;
}

interface RequestResult {
  success: boolean;
  latencyMs: number;
  errorCode?: string;
  errorMessage?: string;
  promptId?: number;
  category?: string;
  complexity?: string;
  promptText?: string;
}

const DEFAULT_PROMPTS = [
  'What is the capital of France?',
  'Explain quantum computing in simple terms',
  'What are the latest trends in AI?',
  'How does blockchain work?',
  'What is the meaning of life?',
  'Tell me about the history of the internet',
  'What is climate change?',
  'Explain machine learning',
  'What are the benefits of renewable energy?',
  'How do neural networks work?',
  'What is the difference between AI and ML?',
  'Explain the theory of relativity',
  'What is cryptocurrency?',
  'How does photosynthesis work?',
  'What is the largest planet in our solar system?',
  'Explain DNA and genetics',
  'What causes earthquakes?',
  'How do vaccines work?',
  'What is dark matter?',
  'Explain the water cycle',
  'What is artificial general intelligence?',
  'How do computers process information?',
  'What is the speed of light?',
  'Explain the big bang theory',
  'What are the main causes of deforestation?',
  'How does GPS work?',
  'What is nanotechnology?',
  'Explain cloud computing',
  'What is the Internet of Things?',
  'How do electric cars work?',
];

function loadPromptsData(): PromptData[] {
  const promptsFile = process.env.LOAD_TEST_PROMPTS_FILE || './scripts/prompts_1000.json';

  if (fs.existsSync(promptsFile)) {
    try {
      const raw = fs.readFileSync(promptsFile, 'utf8');
      const parsed = JSON.parse(raw);

      if (Array.isArray(parsed) && parsed.length > 0) {
        // Check if it's already PromptData format
        if (parsed[0].id && parsed[0].category && parsed[0].text) {
          return parsed as PromptData[];
        }
        
        // Convert simple string array to PromptData
        if (typeof parsed[0] === 'string') {
          return parsed.map((text, idx) => ({
            id: idx + 1,
            category: 'general',
            complexity: 'medium',
            text,
            wordCount: text.split(' ').length
          }));
        }
      }
    } catch (error) {
      console.warn(`Error loading prompts from ${promptsFile}:`, error);
    }
  } else {
    console.warn(`Prompts file ${promptsFile} not found; using defaults.`);
  }

  // Fallback to defaults
  return DEFAULT_PROMPTS.map((text, idx) => ({
    id: idx + 1,
    category: 'general',
    complexity: 'medium',
    text,
    wordCount: text.split(' ').length
  }));
}

function loadPrompts(): string[] {
  return loadPromptsData().map(p => p.text);
}

async function makeRequest(prompt: string): Promise<RequestResult> {
  const startTime = Date.now();

  return new Promise((resolve) => {
    const postData = JSON.stringify({ prompt });

    const options = {
      hostname: 'localhost',
      port: 3000,
      path: '/v1/monitor/grok',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
    };

    const req = http.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        const latencyMs = Date.now() - startTime;

        try {
          const response = JSON.parse(data);

          if (response.success) {
            resolve({ success: true, latencyMs });
          } else {
            resolve({
              success: false,
              latencyMs,
              errorCode: response.error?.code,
              errorMessage: response.error?.message,
            });
          }
        } catch (error) {
          resolve({
            success: false,
            latencyMs,
            errorCode: 'PARSE_ERROR',
            errorMessage: 'Failed to parse response',
          });
        }
      });
    });

    req.on('error', (error) => {
      resolve({
        success: false,
        latencyMs: Date.now() - startTime,
        errorCode: 'REQUEST_ERROR',
        errorMessage: error.message,
      });
    });

    req.write(postData);
    req.end();
  });
}

async function runLoadTest(
  totalRequests: number,
  concurrency: number
): Promise<LoadTestResult> {
  console.log('╔═══════════════════════════════════════════════════╗');
  console.log('║   Grok Scraper Load Test                          ║');
  console.log('╚═══════════════════════════════════════════════════╝\n');
  console.log(`Total requests: ${totalRequests}`);
  console.log(`Concurrency: ${concurrency}`);
  console.log('Starting load test...\n');

  const startTime = new Date();
  const results: RequestResult[] = [];
  const prompts = loadPrompts();
  let completedRequests = 0;

  // Progress bar
  const updateProgress = () => {
    const percentage = ((completedRequests / totalRequests) * 100).toFixed(1);
    const bar = '█'.repeat(Math.floor(completedRequests / totalRequests * 50));
    const empty = '░'.repeat(50 - bar.length);
    process.stdout.write(`\r[${bar}${empty}] ${percentage}% (${completedRequests}/${totalRequests})`);
  };

  // Run requests with concurrency control
  const runBatch = async (batchSize: number): Promise<void> => {
    const promises: Promise<void>[] = [];

    for (let i = 0; i < batchSize; i++) {
      if (results.length >= totalRequests) break;

      const prompt = prompts[results.length % prompts.length];
      const promise = makeRequest(prompt).then((result) => {
        results.push(result);
        completedRequests++;
        updateProgress();
      });

      promises.push(promise);
    }

    await Promise.all(promises);
  };

  // Execute all requests
  while (results.length < totalRequests) {
    await runBatch(concurrency);
  }

  const endTime = new Date();
  console.log('\n\nLoad test completed!\n');

  // Calculate statistics
  const successResults = results.filter(r => r.success);
  const errorResults = results.filter(r => !r.success);

  const latencies = results.map(r => r.latencyMs).sort((a, b) => a - b);
  const successRate = (successResults.length / totalRequests) * 100;

  const errors: { [code: string]: number } = {};
  errorResults.forEach(r => {
    const code = r.errorCode || 'UNKNOWN';
    errors[code] = (errors[code] || 0) + 1;
  });

  const loadTestResult: LoadTestResult = {
    totalRequests,
    successCount: successResults.length,
    errorCount: errorResults.length,
    successRate,
    avgLatencyMs: latencies.reduce((a, b) => a + b, 0) / latencies.length,
    p50LatencyMs: latencies[Math.floor(latencies.length * 0.5)],
    p95LatencyMs: latencies[Math.floor(latencies.length * 0.95)],
    p99LatencyMs: latencies[Math.floor(latencies.length * 0.99)],
    minLatencyMs: latencies[0],
    maxLatencyMs: latencies[latencies.length - 1],
    errors,
    startTime: startTime.toISOString(),
    endTime: endTime.toISOString(),
    durationMs: endTime.getTime() - startTime.getTime(),
  };



  if (Object.keys(errors).length > 0) {
    Object.entries(errors).forEach(([code, count]) => {
      console.log(`  ${code}: ${count}`);
    });
  }

  console.log('═══════════════════════════════════════════════════\n');

  // Save results to files
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
  const jsonPath = `./loadtest-result-${timestamp}.json`;
  const htmlPath = `./loadtest-result-${timestamp}.html`;
  const mdPath = `./loadtest-result-${timestamp}.md`;
  
  // Save JSON
  fs.writeFileSync(jsonPath, JSON.stringify(loadTestResult, null, 2));
  
  // Generate and save HTML report
  const htmlReport = generateHTMLReport(loadTestResult);
  fs.writeFileSync(htmlPath, htmlReport);
  
  // Generate and save Markdown report
  const mdReport = generateMarkdownReport(loadTestResult);
  fs.writeFileSync(mdPath, mdReport);
  
  // Also save latest (backwards compatibility)
  fs.writeFileSync('./loadtest-result.json', JSON.stringify(loadTestResult, null, 2));
  
  console.log(`\n📁 Reports saved:`);
  console.log(`   → JSON:     ${jsonPath}`);
  console.log(`   → HTML:     ${htmlPath}`);
  console.log(`   → Markdown: ${mdPath}\n`);

  // Success criteria check
  if (successRate >= 95) {
    console.log('✓ SUCCESS: Test passed (≥95% success rate)');
  } else {
    console.log('✗ FAILURE: Test failed (<95% success rate)');
  }

  return loadTestResult;
}

// Run load test
const totalRequests = parseInt(process.env.LOAD_TEST_REQUESTS || '1000', 10);
const concurrency = parseInt(process.env.LOAD_TEST_CONCURRENCY || '5', 10);

function generateHTMLReport(result: LoadTestResult): string {
  const statusColor = result.successRate >= 95 ? '#10b981' : result.successRate >= 80 ? '#f59e0b' : '#ef4444';
  const statusIcon = result.successRate >= 95 ? '✓' : result.successRate >= 80 ? '⚠' : '✗';
  
  const categoryRows = Object.entries(result.categoryStats || {})
    .sort((a, b) => a[1].successRate - b[1].successRate)
    .map(([category, stats]) => {
      const color = stats.successRate >= 95 ? '#10b981' : stats.successRate >= 80 ? '#f59e0b' : '#ef4444';
      return `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #374151;">${category}</td>
          <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: center;">${stats.count}</td>
          <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: center;">${stats.successCount}</td>
          <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: center;">${stats.errorCount}</td>
          <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: center; color: ${color}; font-weight: 600;">${stats.successRate.toFixed(1)}%</td>
          <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: right;">${stats.avgLatencyMs.toFixed(0)}ms</td>
        </tr>`;
    }).join('');

  const errorRows = Object.entries(result.errors)
    .sort((a, b) => b[1] - a[1])
    .map(([code, count]) => `
      <tr>
        <td style="padding: 12px; border-bottom: 1px solid #374151;">${code}</td>
        <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: right; font-weight: 600; color: #ef4444;">${count}</td>
        <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: right;">${((count / result.totalRequests) * 100).toFixed(1)}%</td>
      </tr>`).join('');

  const failedPromptsRows = (result.failedPrompts || []).slice(0, 20).map((prompt, idx) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: center;">${idx + 1}</td>
      <td style="padding: 12px; border-bottom: 1px solid #374151;">${prompt.category}</td>
      <td style="padding: 12px; border-bottom: 1px solid #374151; max-width: 400px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${prompt.text}">${prompt.text}</td>
      <td style="padding: 12px; border-bottom: 1px solid #374151;">${prompt.errorCode}</td>
      <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: right;">${prompt.latencyMs}ms</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Load Test Report - ${new Date(result.startTime).toLocaleString()}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #e2e8f0; padding: 40px 20px; }
    .container { max-width: 1400px; margin: 0 auto; }
    h1 { font-size: 2.5rem; margin-bottom: 10px; color: #f1f5f9; }
    h2 { font-size: 1.5rem; margin: 40px 0 20px; color: #cbd5e1; border-bottom: 2px solid #334155; padding-bottom: 10px; }
    .meta { color: #94a3b8; font-size: 0.9rem; margin-bottom: 40px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin-bottom: 40px; }
    .card { background: #1e293b; border-radius: 12px; padding: 24px; border: 1px solid #334155; }
    .card-title { color: #94a3b8; font-size: 0.875rem; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 12px; }
    .card-value { font-size: 2rem; font-weight: 700; color: #f1f5f9; }
    .card-subtitle { color: #64748b; font-size: 0.875rem; margin-top: 8px; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 12px; overflow: hidden; border: 1px solid #334155; }
    thead { background: #334155; }
    th { padding: 16px 12px; text-align: left; font-weight: 600; color: #cbd5e1; text-transform: uppercase; font-size: 0.875rem; letter-spacing: 0.05em; }
    tbody tr:hover { background: #2d3748; }
    .status-badge { display: inline-flex; align-items: center; gap: 8px; font-size: 1.25rem; font-weight: 600; }
    .footer { margin-top: 60px; text-align: center; color: #64748b; font-size: 0.875rem; padding-top: 20px; border-top: 1px solid #334155; }
  </style>
</head>
<body>
  <div class="container">
    <h1>🎯 Load Test Report</h1>
    <div class="meta">
      Generated: ${new Date().toLocaleString()} | 
      Test Duration: ${(result.durationMs / 1000).toFixed(1)}s |
      Started: ${new Date(result.startTime).toLocaleString()} |
      Ended: ${new Date(result.endTime).toLocaleString()}
    </div>

    <div class="grid">
      <div class="card">
        <div class="card-title">Total Requests</div>
        <div class="card-value">${result.totalRequests}</div>
      </div>
      <div class="card">
        <div class="card-title">Success Rate</div>
        <div class="card-value" style="color: ${statusColor};">
          <span class="status-badge">${statusIcon} ${result.successRate.toFixed(1)}%</span>
        </div>
        <div class="card-subtitle">${result.successCount} successful, ${result.errorCount} failed</div>
      </div>
      <div class="card">
        <div class="card-title">Average Latency</div>
        <div class="card-value">${result.avgLatencyMs.toFixed(0)}ms</div>
        <div class="card-subtitle">Median: ${result.p50LatencyMs}ms</div>
      </div>
      <div class="card">
        <div class="card-title">Latency Range</div>
        <div class="card-value" style="font-size: 1.25rem;">${result.minLatencyMs}ms - ${result.maxLatencyMs}ms</div>
        <div class="card-subtitle">p95: ${result.p95LatencyMs}ms | p99: ${result.p99LatencyMs}ms</div>
      </div>
    </div>

    ${Object.keys(result.categoryStats || {}).length > 0 ? `
    <h2>📊 Performance by Category</h2>
    <table>
      <thead>
        <tr>
          <th>Category</th>
          <th style="text-align: center;">Total</th>
          <th style="text-align: center;">Success</th>
          <th style="text-align: center;">Failed</th>
          <th style="text-align: center;">Success Rate</th>
          <th style="text-align: right;">Avg Latency</th>
        </tr>
      </thead>
      <tbody>
        ${categoryRows}
      </tbody>
    </table>
    ` : ''}

    ${Object.keys(result.errors).length > 0 ? `
    <h2>❌ Error Breakdown</h2>
    <table>
      <thead>
        <tr>
          <th>Error Code</th>
          <th style="text-align: right;">Count</th>
          <th style="text-align: right;">Percentage</th>
        </tr>
      </thead>
      <tbody>
        ${errorRows}
      </tbody>
    </table>
    ` : '<h2>✅ No Errors Detected</h2>'}

    ${(result.failedPrompts || []).length > 0 ? `
    <h2>🔍 Failed Prompts Sample (First 20)</h2>
    <table>
      <thead>
        <tr>
          <th style="text-align: center;">#</th>
          <th>Category</th>
          <th>Prompt</th>
          <th>Error</th>
          <th style="text-align: right;">Latency</th>
        </tr>
      </thead>
      <tbody>
        ${failedPromptsRows}
      </tbody>
    </table>
    ` : ''}

    <div class="footer">
      <p>Grok Scraper Load Test | Generated by loadtest.ts</p>
    </div>
  </div>
</body>
</html>`;
}

function generateMarkdownReport(result: LoadTestResult): string {
  const statusEmoji = result.successRate >= 95 ? '✅' : result.successRate >= 80 ? '⚠️' : '❌';
  
  let md = `# ${statusEmoji} Load Test Report\n\n`;
  md += `**Generated:** ${new Date().toLocaleString()}\n\n`;
  md += `**Test Period:** ${new Date(result.startTime).toLocaleString()} → ${new Date(result.endTime).toLocaleString()}\n\n`;
  md += `**Duration:** ${(result.durationMs / 1000).toFixed(1)} seconds\n\n`;
  md += `---\n\n`;
  
  md += `## 📊 Overall Results\n\n`;
  md += `| Metric | Value |\n`;
  md += `|--------|-------|\n`;
  md += `| Total Requests | ${result.totalRequests} |\n`;
  md += `| ✅ Successful | ${result.successCount} (${result.successRate.toFixed(1)}%) |\n`;
  md += `| ❌ Failed | ${result.errorCount} (${((result.errorCount / result.totalRequests) * 100).toFixed(1)}%) |\n`;
  md += `| **Success Rate** | **${result.successRate.toFixed(1)}%** |\n\n`;
  
  md += `## ⏱️ Latency Statistics\n\n`;
  md += `| Metric | Value |\n`;
  md += `|--------|-------|\n`;
  md += `| Average | ${result.avgLatencyMs.toFixed(0)}ms |\n`;
  md += `| Median (p50) | ${result.p50LatencyMs}ms |\n`;
  md += `| p95 | ${result.p95LatencyMs}ms |\n`;
  md += `| p99 | ${result.p99LatencyMs}ms |\n`;
  md += `| Min | ${result.minLatencyMs}ms |\n`;
  md += `| Max | ${result.maxLatencyMs}ms |\n\n`;
  
  if (Object.keys(result.categoryStats || {}).length > 0) {
    md += `## 📂 Performance by Category\n\n`;
    md += `| Category | Total | Success | Failed | Success Rate | Avg Latency |\n`;
    md += `|----------|-------|---------|--------|--------------|-------------|\n`;
    Object.entries(result.categoryStats || {})
      .sort((a, b) => a[1].successRate - b[1].successRate)
      .forEach(([category, stats]) => {
        const icon = stats.successRate >= 95 ? '✅' : stats.successRate >= 80 ? '⚠️' : '❌';
        md += `| ${icon} ${category} | ${stats.count} | ${stats.successCount} | ${stats.errorCount} | ${stats.successRate.toFixed(1)}% | ${stats.avgLatencyMs.toFixed(0)}ms |\n`;
      });
    md += `\n`;
  }
  
  if (Object.keys(result.errors).length > 0) {
    md += `## ❌ Error Breakdown\n\n`;
    md += `| Error Code | Count | Percentage |\n`;
    md += `|------------|-------|------------|\n`;
    Object.entries(result.errors)
      .sort((a, b) => b[1] - a[1])
      .forEach(([code, count]) => {
        md += `| ${code} | ${count} | ${((count / result.totalRequests) * 100).toFixed(1)}% |\n`;
      });
    md += `\n`;
  }
  
  if (result.failedPrompts && result.failedPrompts.length > 0) {
    md += `## 🔍 Failed Prompts (Top 10)\n\n`;
    result.failedPrompts.slice(0, 10).forEach((prompt, idx) => {
      md += `${idx + 1}. **[${prompt.category}]** ${prompt.text.substring(0, 80)}...\n`;
      md += `   - Error: \`${prompt.errorCode}\` - ${prompt.errorMessage}\n`;
      md += `   - Latency: ${prompt.latencyMs}ms\n\n`;
    });
  }
  
  md += `---\n\n`;
  md += `**Test Status:** ${result.successRate >= 95 ? '✅ PASSED' : '❌ FAILED'} `;
  md += `(Target: ≥95% success rate)\n`;
  
  return md;
}

runLoadTest(totalRequests, concurrency).catch(error => {
  console.error('Load test error:', error);
  process.exit(1);
});

