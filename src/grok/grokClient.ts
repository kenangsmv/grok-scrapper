import { IGrokRunner, GrokRawResult } from './types';
import {
  MonitorGrokRequest,
  MonitorGrokResponse,
  MonitorGrokResult,
  Source,
} from '../common/schema';
import { GrokScraperError } from '../common/errors';

export class GrokClient {
  constructor(private runner: IGrokRunner) {}

  async monitor(request: MonitorGrokRequest): Promise<MonitorGrokResponse> {
    try {

      this.validateRequest(request);

      const rawResult = await this.runner.query(request);

      const result = this.mapToMonitorResult(rawResult, request);

      return {
        success: true,
        result,
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  private validateRequest(request: MonitorGrokRequest): void {
    if (!request.prompt || request.prompt.trim().length === 0) {
      throw new Error('Prompt is required and cannot be empty');
    }

    if (request.prompt.length > 10000) {
      throw new Error('Prompt exceeds maximum length of 10000 characters');
    }
  }

  private mapToMonitorResult(
    raw: GrokRawResult,
    request: MonitorGrokRequest
  ): MonitorGrokResult {
    const result: MonitorGrokResult = {
      text: raw.text,
      sources: this.buildSources(raw),
    };

    if (request.include?.markdown) {
      result.markdown = raw.markdown || raw.text;
    }

    if (request.include?.html && raw.html) {
      result.html = raw.html;
    }

    if (raw.webSearchResults) {
      result.webSearchResults = raw.webSearchResults;
    }

    if (raw.webpageUrls) {
      result.webpageUrls = raw.webpageUrls;
    }

    if (raw.xpostIds) {
      result.xpostIds = raw.xpostIds;
    }

    if (raw.xposts) {
      result.xposts = raw.xposts;
    }

    return result;
  }

  private buildSources(raw: GrokRawResult): Source[] {
    const sources: Source[] = [];

    if (raw.webSearchResults && Array.isArray(raw.webSearchResults)) {
      raw.webSearchResults.forEach((result, index) => {
        if (result.url) {
          sources.push({
            position: sources.length + 1,
            url: result.url,
            label: result.title || result.siteName,
            description: result.preview || result.description,
          });
        }
      });
    }

    if (raw.xposts && Array.isArray(raw.xposts)) {
      raw.xposts.forEach(post => {
        if (post.postId) {
          const url = `https://x.com/${post.username}/status/${post.postId}`;
          sources.push({
            position: sources.length + 1,
            url,
            label: post.name || `@${post.username}`,
            description: post.text,
          });
        }
      });
    }

    return sources.slice(0, 10);
  }

  private handleError(error: unknown): MonitorGrokResponse {
    if (error instanceof GrokScraperError) {
      return {
        success: false,
        error: {
          code: error.code,
          message: error.message,
        },
      };
    }

    const err = error as Error;
    return {
      success: false,
      error: {
        code: 'UNKNOWN',
        message: err.message || 'An unknown error occurred',
      },
    };
  }
}

