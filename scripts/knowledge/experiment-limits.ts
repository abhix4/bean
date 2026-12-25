/** Experimental runner only. Legacy HTTP parser and production limits are unchanged. */
export const experimentLimits = {
  maxPages: 30,
  maxBytes: 10 * 1024 ** 2,
  maxArtifactBytes: 8 * 1024 ** 2,
  maxRssMiB: 3072,
  timeoutMs: 300000,
  maxChunks: 2000,
} as const;
