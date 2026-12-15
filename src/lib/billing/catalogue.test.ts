import { describe, expect, it } from "vitest";
import { plans, catalogueLimits } from "./catalogue";

describe("approved ONYX display catalogue", () => {
  it("keeps the four fixed prices and APEX outside fixed-price checkout", () => {
    expect(plans.map(({ code, price }) => [code, price])).toEqual([
      ["spark", 0],
      ["core", 499],
      ["orbit", 2499],
      ["nexus", 9999],
    ]);
  });
  it("uses the approved CORE 1GB storage", () => {
    expect(catalogueLimits.core.storageBytes).toBe(1073741824);
  });
  it("uses the approved ORBIT 10GB storage", () => {
    expect(catalogueLimits.orbit.storageBytes).toBe(10737418240);
  });
  it("uses the approved NEXUS 30GB storage", () => {
    expect(catalogueLimits.nexus.storageBytes).toBe(32212254720);
  });
  it("keeps ORBIT capacity at 100 students per class", () => {
    expect(catalogueLimits.orbit.studentsPerClass).toBe(100);
  });
  it("keeps CORE question-bank capacity at 200", () => {
    expect(catalogueLimits.core.questionBankTotal).toBe(200);
  });
});
