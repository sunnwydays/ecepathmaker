import { defaultYears, StudyYears } from "./magellan";

/** The year a student is in now */
export type Stage = "1" | "2" | "3" | "pey" | "4";

/** When a student was admitted and when their study years start */
export const studyPlanFor = (
  stage: Stage,
  pey: boolean,
  today = new Date()
): { admitted: number; years: StudyYears } => {
  // The September the current academic year began
  const now = defaultYears(today).third - 1;
  const third = {
    "1": now + 2,
    "2": now + 1,
    "3": now,
    pey: now - 1,
    "4": pey ? now - 2 : now - 1,
  }[stage];
  // Someone on PEY has a work year between third and fourth, whatever was answered
  const gap = pey || stage === "pey" ? 2 : 1;
  return { admitted: third - 2, years: { third, fourth: third + gap } };
};
