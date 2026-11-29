import { describe, expect, it } from "vitest";

import {
  PULL_REFRESH_MAX,
  PULL_REFRESH_SLOP,
  pullOffset,
  shouldRefresh,
} from "./pull-to-refresh";

describe("pullOffset", () => {
  it("resta fermo sotto la soglia di riconoscimento e verso l'alto", () => {
    expect(pullOffset(-40)).toBe(0);
    expect(pullOffset(0)).toBe(0);
    expect(pullOffset(PULL_REFRESH_SLOP)).toBe(0);
    expect(pullOffset(Number.NaN)).toBe(0);
  });

  it("cresce col dito senza superare il massimo", () => {
    const values = [20, 60, 120, 240, 2000].map(pullOffset);
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeGreaterThan(values[i - 1]!);
    }
    expect(values.at(-1)!).toBeLessThan(PULL_REFRESH_MAX);
  });

  it("aggiorna solo con un trascinamento deciso", () => {
    expect(shouldRefresh(pullOffset(60))).toBe(false);
    expect(shouldRefresh(pullOffset(260))).toBe(true);
  });
});
