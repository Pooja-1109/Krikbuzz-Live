export const BUCKETS = ["0-5", "6-10", "11+"];

export function bucketOf(runs) {
  if (!Number.isInteger(runs) || runs < 0) {
    throw new Error(`Invalid over runs: ${runs}`);
  }
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function isValidBucket(bucket) {
  return BUCKETS.includes(bucket);
}

export function pointsFor(predictedBucket, actualBucket) {
  const predictedIdx = BUCKETS.indexOf(predictedBucket);
  const actualIdx = BUCKETS.indexOf(actualBucket);

  if (predictedIdx === -1 || actualIdx === -1) {
    throw new Error(`Invalid bucket comparison: ${predictedBucket} vs ${actualBucket}`);
  }

  const diff = Math.abs(predictedIdx - actualIdx);
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}
