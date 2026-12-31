import type { Observation } from "./observation.ts";

/**
 * The published statistics for one group. `rate` is a fraction of observed outcomes, and is null when no
 * outcome was observed. Percentiles are null when no duration was recorded.
 */
export type GroupSummary = {
  count: number;
  observed: number;
  errors: number;
  rate: number | null;
  timed: number;
  p50: number | null;
  p95: number | null;
};

/** Accumulates the observations of one group while a window is collected. */
export class GroupStatistics {
  private count = 0;
  private observed = 0;
  private errors = 0;
  private readonly durations: number[] = [];

  record(observation: Observation) {
    this.count++;
    if (observation.outcome !== "unobserved") this.observed++;
    if (observation.outcome === "error") this.errors++;
    if (observation.duration !== null) this.durations.push(observation.duration);
  }

  summarize(): GroupSummary {
    const sorted = this.durations.toSorted((a, b) => a - b);
    return {
      count: this.count,
      observed: this.observed,
      errors: this.errors,
      rate: this.observed ? this.errors / this.observed : null,
      timed: sorted.length,
      p50: nearestRank(sorted, 0.5),
      p95: nearestRank(sorted, 0.95),
    };
  }
}

/** The nearest-rank percentile: the smallest value with at least `fraction` of the values at or below it. */
export function nearestRank(sorted: readonly number[], fraction: number) {
  return sorted[Math.ceil(sorted.length * fraction) - 1] ?? null;
}
