import * as http from 'http';
import * as fs from 'fs';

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
  startTime: string;
  endTime: string;
  durationMs: number;
}

interface RequestResult {
  success: boolean;
  latencyMs: number;
  errorCode?: string;
  errorMessage?: string;
}

const PROMPTS = [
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

      const prompt = PROMPTS[results.length % PROMPTS.length];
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

  // Save results to file
  const outputPath = './loadtest-result.json';
  fs.writeFileSync(outputPath, JSON.stringify(loadTestResult, null, 2));
  console.log(`Results saved to: ${outputPath}\n`);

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

runLoadTest(totalRequests, concurrency).catch(error => {
  console.error('Load test error:', error);
  process.exit(1);
});

