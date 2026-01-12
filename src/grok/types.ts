import { MonitorGrokRequest, MonitorGrokResult } from '../common/schema';

export interface GrokRawResult {
  text: string;
  markdown?: string;
  html?: string;
  webSearchResults?: any[];
  webpageUrls?: string[];
  xpostIds?: string[];
  xposts?: any[];
}

export interface IGrokRunner {
  query(request: MonitorGrokRequest): Promise<GrokRawResult>;
}

