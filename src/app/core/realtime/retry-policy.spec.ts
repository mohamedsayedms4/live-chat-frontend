import { nextRetryDelay } from './retry-policy';

const noJitter = (): number => 0;

describe('nextRetryDelay', () => {
  it('retries at once, then backs off', () => {
    expect([0, 1, 2, 3, 4].map((attempt) => nextRetryDelay(attempt, noJitter))).toEqual([
      0, 2_000, 5_000, 10_000, 20_000,
    ]);
  });

  it('keeps retrying every 30 seconds, never giving up', () => {
    expect(nextRetryDelay(5, noJitter)).toBe(30_000);
    expect(nextRetryDelay(500, noJitter)).toBe(30_000);
  });

  it('adds up to two seconds of jitter so clients don’t all return at once', () => {
    expect(nextRetryDelay(3, () => 0.999)).toBe(11_998);
  });
});
