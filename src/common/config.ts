import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config();

export interface AppConfig {
  port: number;
  grokUrl: string;
  grokStorageState: string;
  concurrency: number;
  timeoutMs: number;
  stableMs: number;
  htmlStorageDir: string;
  htmlTtlMs: number;
}

function getEnvNumber(key: string, defaultValue: number): number {
  const value = process.env[key];
  if (!value) return defaultValue;
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new Error(`Environment variable ${key} must be a valid number, got: ${value}`);
  }
  return parsed;
}

function getEnvString(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

export function loadConfig(): AppConfig {
  return {
    port: getEnvNumber('PORT', 3000),
    grokUrl: getEnvString('GROK_URL', 'https://grok.com'),
    grokStorageState: getEnvString('GROK_STORAGE_STATE', './storageState.json'),
    concurrency: getEnvNumber('CONCURRENCY', 5),
    timeoutMs: getEnvNumber('TIMEOUT_MS', 60000),
    stableMs: getEnvNumber('STABLE_MS', 3000),
    htmlStorageDir: getEnvString('HTML_STORAGE_DIR', './storage'),
    htmlTtlMs: getEnvNumber('HTML_TTL_MS', 3600000),
  };
}

export const config = loadConfig();

