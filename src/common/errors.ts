export enum ErrorCode {
  AUTH_REQUIRED = 'AUTH_REQUIRED',
  CAPTCHA_REQUIRED = 'CAPTCHA_REQUIRED',
  TIMEOUT = 'TIMEOUT',
  SELECTOR_NOT_FOUND = 'SELECTOR_NOT_FOUND',
  RATE_LIMITED = 'RATE_LIMITED',
  UNKNOWN = 'UNKNOWN',
}

export class GrokScraperError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public retryable: boolean = false
  ) {
    super(message);
    this.name = 'GrokScraperError';
    Object.setPrototypeOf(this, GrokScraperError.prototype);
  }
}

export class AuthRequiredError extends GrokScraperError {
  constructor(message: string = 'Authentication required. Please run yarn auth to generate storageState.json') {
    super(ErrorCode.AUTH_REQUIRED, message, false);
    this.name = 'AuthRequiredError';
  }
}

export class CaptchaRequiredError extends GrokScraperError {
  constructor(message: string = 'CAPTCHA detected. Manual intervention required') {
    super(ErrorCode.CAPTCHA_REQUIRED, message, false);
    this.name = 'CaptchaRequiredError';
  }
}

export class TimeoutError extends GrokScraperError {
  constructor(message: string = 'Operation timed out') {
    super(ErrorCode.TIMEOUT, message, true);
    this.name = 'TimeoutError';
  }
}

export class SelectorNotFoundError extends GrokScraperError {
  constructor(selector: string) {
    super(ErrorCode.SELECTOR_NOT_FOUND, `Selector not found: ${selector}`, true);
    this.name = 'SelectorNotFoundError';
  }
}

export class RateLimitedError extends GrokScraperError {
  constructor(message: string = 'Rate limited by Grok') {
    super(ErrorCode.RATE_LIMITED, message, true);
    this.name = 'RateLimitedError';
  }
}

export function isRetryableError(error: Error): boolean {
  if (error instanceof GrokScraperError) {
    return error.retryable;
  }
  // Network errors, browser crashes, etc. are retryable
  return true;
}

