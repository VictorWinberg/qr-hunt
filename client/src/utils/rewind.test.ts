import { describe, expect, it } from "vitest";
import { formatHour, formatKm, isRewindSeason, rewindYear } from "./rewind";

describe("rewindYear", () => {
  it("is the current year in December", () => {
    expect(rewindYear({ year: 2026, month: 11 })).toBe(2026);
  });

  it("is the previous year the rest of the time", () => {
    expect(rewindYear({ year: 2027, month: 0 })).toBe(2026);
    expect(rewindYear({ year: 2027, month: 10 })).toBe(2026);
  });
});

describe("isRewindSeason", () => {
  it("covers December and January only", () => {
    expect(isRewindSeason({ year: 2026, month: 11 })).toBe(true);
    expect(isRewindSeason({ year: 2027, month: 0 })).toBe(true);
    expect(isRewindSeason({ year: 2027, month: 1 })).toBe(false);
    expect(isRewindSeason({ year: 2026, month: 10 })).toBe(false);
  });
});

describe("formatting", () => {
  it("shows one decimal for short distances", () => {
    expect(formatKm(2696, "en")).toBe("2.7");
    expect(formatKm(0, "en")).toBe("0");
  });

  it("drops decimals for long distances", () => {
    expect(formatKm(123456, "en")).toBe("123");
  });

  it("pads the hour", () => {
    expect(formatHour(7)).toBe("07:00");
    expect(formatHour(13)).toBe("13:00");
  });
});
