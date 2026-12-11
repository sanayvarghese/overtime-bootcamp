import { describe, expect, it } from "vitest";
import { normalizePassportNumber, normalizePhone } from "./utils";

describe("auth input normalization", () => {
  it("normalizes passport numbers to trimmed uppercase", () => {
    expect(normalizePassportNumber("  ovt26-00125  ")).toBe("OVT26-00125");
  });

  it("normalizes phone numbers to last 10 digits", () => {
    expect(normalizePhone("+91 98765-43210")).toBe("9876543210");
    expect(normalizePhone("09876543210")).toBe("9876543210");
    expect(normalizePhone("9876543210")).toBe("9876543210");
  });
});
