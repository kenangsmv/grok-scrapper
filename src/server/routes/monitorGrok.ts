import { Router, Request, Response } from 'express';
import { GrokClient } from '../../grok/grokClient';
import { GrokUiRunner } from '../../grok/ui/grokUiRunner';
import { MonitorGrokRequest } from '../../common/schema';

const router = Router();

// Initialize Grok client
const grokRunner = new GrokUiRunner();
const grokClient = new GrokClient(grokRunner);

router.post('/v1/monitor/grok', async (req: Request, res: Response) => {
  const startTime = Date.now();
  const request: MonitorGrokRequest = req.body;

  console.log(`[${new Date().toISOString()}] POST /v1/monitor/grok - Prompt: ${request.prompt?.substring(0, 50)}...`);

  try {
    const result = await grokClient.monitor(request);
    const duration = Date.now() - startTime;

    console.log(`[${new Date().toISOString()}] Request completed in ${duration}ms - Success: ${result.success}`);

    res.json(result);
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`[${new Date().toISOString()}] Request failed after ${duration}ms:`, error);

    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error instanceof Error ? error.message : 'Internal server error',
      },
    });
  }
});

export default router;

