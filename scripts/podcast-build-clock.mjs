// Preload only for a PR verification build so its feed and catalog check share one cutoff.
import assert from 'node:assert/strict';

const asOf = Number(process.env.PODCAST_AS_OF);
assert.ok(Number.isSafeInteger(asOf) && asOf > 0, 'PODCAST_AS_OF must be a Unix timestamp in milliseconds');
Date.now = () => asOf;
