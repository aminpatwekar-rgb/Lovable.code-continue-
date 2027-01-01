import { describe, expect, it } from "vitest";
import { plans, catalogueLimits, apexDetails } from "./catalogue";

describe("approved ONYX display catalogue", () => {
  it("keeps the three fixed prices and APEX outside fixed-price checkout", () => {
    expect(plans.map(({ code, price }) => [code, price])).toEqual([
      ["spark", 0],
      ["core", 499],
      ["orbit", 2499],
    ]);
  });
  it("uses the approved monthly AI credit allowances and ORBIT rollover cap", () => {
    expect(plans.map(({ code, ai }) => [code, ai])).toEqual([
      ["spark", "30 AI credits/month"],
      ["core", "150 AI credits/month"],
      ["orbit", "900 AI credits/month · up to 300 rollover credits"],
    ]);
  });
  it("shows the approved AI action costs and free saved-transcription reviews", () => {
    const core = plans.find(({ code }) => code === "core");
    const orbit = plans.find(({ code }) => code === "orbit");
    const coreCredits = core?.details.find(({ title }) => title === "150 AI credits/month")?.description;
    expect(coreCredits).toContain("quiz questions cost 1 credit each");
    expect(coreCredits).toContain("rubric generation and AI writing checks cost 2 credits each");
    expect(coreCredits).toContain("handwriting transcription costs 3 credits");
    expect(coreCredits).toContain("Re-viewing saved transcriptions is free");
    expect(orbit?.features).toContain("Shared AI credit pool for approved co-teachers");
    expect(orbit?.details.find(({ title }) => title.startsWith("900 AI credits/month"))?.description)
      .toContain("No more than 300 unused credits roll over");
  });
  it("includes the APEX default AI allowance", () => {
    expect(apexDetails[0]?.title).toBe("2,000 AI credits/month default");
  });
  it("uses the approved CORE 1GB storage", () => {
    expect(catalogueLimits.core.storageBytes).toBe(1073741824);
  });
  it("uses the approved ORBIT 10GB storage", () => {
    expect(catalogueLimits.orbit.storageBytes).toBe(10737418240);
  });
  it("keeps ORBIT capacity at 100 students per class", () => {
    expect(catalogueLimits.orbit.studentsPerClass).toBe(100);
  });
  it("keeps CORE question-bank capacity at 200", () => {
    expect(catalogueLimits.core.questionBankTotal).toBe(200);
  });
});
