export interface GovernanceSource {
  getCurrentScript(): { getRemainingUsage(): number };
}

export function createGovernance(source: GovernanceSource) {
  const remaining = () => source.getCurrentScript().getRemainingUsage();

  function hasAtLeast(minimum: number): boolean {
    if (!Number.isSafeInteger(minimum) || minimum < 0) {
      throw new RangeError('Minimum units must be a non-negative integer.');
    }
    return remaining() >= minimum;
  }

  return { remaining, hasAtLeast };
}
