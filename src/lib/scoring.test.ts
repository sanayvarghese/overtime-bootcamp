import { describe, expect, it } from "vitest";
import { calculateCompanyScore, computeWeightedBase } from "./scoring";

describe("company weighted scoring", () => {
  it("computes 90-point weighted base score accurately", () => {
    expect(
      computeWeightedBase({
        departmental: 100,
        collaboration: 100,
        integrated: 100,
        presentation: 100,
      })
    ).toBe(90);

    expect(
      computeWeightedBase({
        departmental: 80, // 28
        collaboration: 70, // 14
        integrated: 60, // 15
        presentation: 50, // 5
      })
    ).toBe(62);
  });

  it("caps side quest bonus at 10 points and clamps final score 0-100", () => {
    const res = calculateCompanyScore({
      evaluations: [
        { departmental: 100, collaboration: 100, integrated: 100, presentation: 100 },
      ],
      sideQuestRawPoints: 35,
      penaltyPoints: 0,
    });
    expect(res.baseScore).toBe(90);
    expect(res.sideQuestBonus).toBe(10);
    expect(res.finalScore).toBe(100);
  });

  it("averages multiple judges and subtracts penalties", () => {
    const res = calculateCompanyScore({
      evaluations: [
        { departmental: 80, collaboration: 80, integrated: 80, presentation: 80 }, // 72
        { departmental: 60, collaboration: 60, integrated: 60, presentation: 60 }, // 54
      ],
      sideQuestRawPoints: 5,
      penaltyPoints: 3,
    });
    expect(res.baseScore).toBe(63);
    expect(res.sideQuestBonus).toBe(5);
    expect(res.finalScore).toBe(65);
  });
});
