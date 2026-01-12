
export interface MonitorGrokRequest {
  prompt: string;
  country?: string;
  include?: {
    markdown?: boolean;
    html?: boolean;
  };
}

export interface Source {
  position: number;
  url: string;
  label?: string;
  description?: string;
}

export type GrokWebSearchResult = {
  url: string;
  title?: string;
  preview?: string;
  searchEngineText?: string;
  description?: string;
  siteName?: string;
  metadataTitle?: string;
  creator?: string;
  image?: string;
  favicon?: string;
  citationId?: string;
};

export type GrokXPostPublicMetrics = {
  viewCount?: number;
  likeCount?: number;
  replyCount?: number;
  retweetCount?: number;
  quoteCount?: number;
};

export type GrokXPostEntityUrl = {
  url: string;
  expandedUrl?: string;
  displayUrl?: string;
  start?: number;
  end?: number;
};

export type GrokXPostEntityHashtag = {
  tag: string;
  start?: number;
  end?: number;
};

export type GrokXPostEntityMention = {
  username?: string;
  start?: number;
  end?: number;
};

export type GrokXPostEntities = {
  media?: unknown[];
  urls?: GrokXPostEntityUrl[];
  hashtags?: GrokXPostEntityHashtag[];
  mentions?: GrokXPostEntityMention[];
};

export type GrokXPost = {
  username: string;
  name?: string;
  text?: string;
  createTime?: string;
  profileImageUrl?: string;
  postId: string;
  citationId?: string;
  parent?: GrokXPost | null;
  parentPostId?: string;
  quote?: unknown | null;
  verifiedType?: string;

  publicMetrics?: GrokXPostPublicMetrics;
  entities?: GrokXPostEntities;
};

export interface MonitorGrokResult {
  text: string;
  markdown?: string;
  html?: string;
  sources: Source[];
  webSearchResults?: GrokWebSearchResult[];
  webpageUrls?: string[];
  xpostIds?: string[];
  xposts?: GrokXPost[];
}

export interface MonitorGrokResponse {
  success: boolean;
  result?: MonitorGrokResult;
  error?: { code: string; message: string };
}

