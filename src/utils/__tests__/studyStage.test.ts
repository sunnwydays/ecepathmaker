import { Stage, studyPlanFor } from "../studyStage";

const DECEMBER_2026 = new Date(2026, 11, 15);
const plan = (stage: Stage, pey: boolean, today = DECEMBER_2026) => studyPlanFor(stage, pey, today);

test.each([
  ["1", true, 2026, 2028, 2030],
  ["1", false, 2026, 2028, 2029],
  ["2", true, 2025, 2027, 2029],
  ["2", false, 2025, 2027, 2028],
  ["3", true, 2024, 2026, 2028],
  ["3", false, 2024, 2026, 2027],
  // On PEY there is always a work year, whatever the other answer says
  ["pey", true, 2023, 2025, 2027],
  ["pey", false, 2023, 2025, 2027],
  ["4", true, 2022, 2024, 2026],
  ["4", false, 2023, 2025, 2026],
] as const)("year %s (PEY %s) in December 2026", (stage, pey, admitted, third, fourth) => {
  expect(plan(stage, pey)).toEqual({ admitted, years: { third, fourth } });
});

test("the academic year changes in September", () => {
  expect(plan("2", true, new Date(2027, 6, 1))).toEqual({
    admitted: 2025,
    years: { third: 2027, fourth: 2029 },
  });
  expect(plan("2", true, new Date(2027, 8, 1))).toEqual({
    admitted: 2026,
    years: { third: 2028, fourth: 2030 },
  });
});
