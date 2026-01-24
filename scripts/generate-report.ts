/**
 * Generate HTML and Markdown reports from loadtest-result.json
 */
import * as fs from 'fs';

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

function generateHTMLReport(result: LoadTestResult): string {
  const statusColor = result.successRate >= 95 ? '#10b981' : result.successRate >= 80 ? '#f59e0b' : '#ef4444';
  const statusIcon = result.successRate >= 95 ? '✅' : result.successRate >= 80 ? '⚠️' : '❌';
  
  const categoryRows = result.categoryStats ? Object.entries(result.categoryStats)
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
    }).join('') : '';

  const errorRows = Object.entries(result.errors)
    .sort((a, b) => b[1] - a[1])
    .map(([code, count]) => `
      <tr>
        <td style="padding: 12px; border-bottom: 1px solid #374151;">${code}</td>
        <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: right; font-weight: 600; color: #ef4444;">${count}</td>
        <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: right;">${((count / result.totalRequests) * 100).toFixed(1)}%</td>
      </tr>`).join('');

  const failedPromptsRows = result.failedPrompts ? result.failedPrompts.slice(0, 20).map((prompt, idx) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: center;">${idx + 1}</td>
      <td style="padding: 12px; border-bottom: 1px solid #374151;">${prompt.category}</td>
      <td style="padding: 12px; border-bottom: 1px solid #374151; max-width: 400px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${prompt.text.replace(/"/g, '&quot;')}">${prompt.text}</td>
      <td style="padding: 12px; border-bottom: 1px solid #374151;">${prompt.errorCode}</td>
      <td style="padding: 12px; border-bottom: 1px solid #374151; text-align: right;">${prompt.latencyMs}ms</td>
    </tr>`).join('') : '';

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
    table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 12px; overflow: hidden; border: 1px solid #334155; margin-bottom: 40px; }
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

    ${result.categoryStats && Object.keys(result.categoryStats).length > 0 ? `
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

    ${result.failedPrompts && result.failedPrompts.length > 0 ? `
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
  
  if (result.categoryStats && Object.keys(result.categoryStats).length > 0) {
    md += `## 📂 Performance by Category\n\n`;
    md += `| Category | Total | Success | Failed | Success Rate | Avg Latency |\n`;
    md += `|----------|-------|---------|--------|--------------|-------------|\n`;
    Object.entries(result.categoryStats)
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
      md += `${idx + 1}. **[${prompt.category}]** ${prompt.text.substring(0, 80)}${prompt.text.length > 80 ? '...' : ''}\n`;
      md += `   - Error: \`${prompt.errorCode}\` - ${prompt.errorMessage}\n`;
      md += `   - Latency: ${prompt.latencyMs}ms\n\n`;
    });
  }
  
  md += `---\n\n`;
  md += `**Test Status:** ${result.successRate >= 95 ? '✅ PASSED' : '❌ FAILED'} `;
  md += `(Target: ≥95% success rate)\n`;
  
  return md;
}

// Main
const inputFile = process.argv[2] || './loadtest-result.json';

if (!fs.existsSync(inputFile)) {
  console.error(`Error: File ${inputFile} not found`);
  process.exit(1);
}

console.log(`📖 Reading ${inputFile}...`);
const result: LoadTestResult = JSON.parse(fs.readFileSync(inputFile, 'utf8'));

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
const htmlPath = inputFile.replace('.json', `-report-${timestamp}.html`);
const mdPath = inputFile.replace('.json', `-report-${timestamp}.md`);

console.log('📝 Generating HTML report...');
const htmlReport = generateHTMLReport(result);
fs.writeFileSync(htmlPath, htmlReport);
console.log(`✅ HTML report saved: ${htmlPath}`);

console.log('📝 Generating Markdown report...');
const mdReport = generateMarkdownReport(result);
fs.writeFileSync(mdPath, mdReport);
console.log(`✅ Markdown report saved: ${mdPath}`);

console.log('\n✨ Reports generated successfully!');

