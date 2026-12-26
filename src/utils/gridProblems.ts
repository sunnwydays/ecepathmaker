import {
  CourseList,
  CoursesOnGrid,
  CoursesUsed,
  GridPosition,
  YearTerm,
} from "../types/types";
import { withoutCoreCourses } from "../data/coreCourses";
import { studyTerms } from "./emptyGrid";
import { getValidYearTerms } from "./getValidYearTerms";
import { getYearTerm } from "./getYearTerm";

type Req = string | string[];

const TERM_NAMES: Record<string, string> = {
  XX: "before 3rd year",
  "3F": "3rd year fall",
  "3S": "3rd year winter",
  "4F": "4th year fall",
  "4S": "4th year winter",
  "5F": "5th year fall",
  "5S": "5th year winter",
};

/** "3rd year fall" for "3F" */
export const termName = (term: string) => TERM_NAMES[term] ?? term;

const reqText = (req: Req) => (Array.isArray(req) ? req.join(" or ") : req);

export interface PlanCourses {
  courses: CourseList;
  coursesUsed: CoursesUsed;
  coursesOnGrid: CoursesOnGrid;
}

/**
 * Why a course cannot go in a term, or null when it can. Uses the same rules
 * as the red cells while dragging, so the two always agree.
 */
export const explainTerm = (
  code: string,
  term: YearTerm,
  { courses, coursesUsed, coursesOnGrid }: PlanCourses
): string | null => {
  const course = courses[code];
  if (!course) return null;
  if (getValidYearTerms({ coursesOnGrid, coursesUsed, course })[term]) return null;

  if (course.onlyF && term.endsWith("S")) return `${code} is fall only`;
  if (course.onlyS && term.endsWith("F")) return `${code} is winter only`;

  const missing = (reqs: Req[]) =>
    reqs.filter((req) => ![req].flat().some((c) => coursesUsed[c]));
  const preqs = withoutCoreCourses(course.preq);
  const coreqs = withoutCoreCourses(course.coreq);

  const missingPreqs = missing(preqs);
  if (missingPreqs.length) {
    return `${code} needs ${missingPreqs.map(reqText).join(", and ")} first`;
  }
  const missingCoreqs = missing(coreqs);
  if (missingCoreqs.length) {
    return `${code} needs ${missingCoreqs.map(reqText).join(", and ")} in the same term or earlier`;
  }

  // Everything is on the grid, so the course is only too early
  const placed = (reqs: Req[]) =>
    reqs
      .flat()
      .filter((c) => coursesUsed[c] && getYearTerm(coursesUsed[c]) !== "XX")
      .map((c) => `${c} (${getYearTerm(coursesUsed[c])})`);
  const after = placed(preqs);
  const alongside = placed(coreqs);
  return [
    after.length && `${code} must come after ${after.join(", ")}`,
    alongside.length &&
      `${after.length ? "" : `${code} must come `}with or after ${alongside.join(", ")}`,
  ]
    .filter(Boolean)
    .join(", and ");
};

/** Why a course fits no study term yet, or null when it fits one (full or not). */
export const whyNotYet = (code: string, plan: PlanCourses): string | null => {
  const terms = studyTerms(plan.coursesOnGrid);
  const reasons = terms.map((term) => explainTerm(code, term, plan));
  if (reasons.includes(null)) return null;
  // In the last term it is offered, only what is missing stands in the way
  return reasons[terms.length - (plan.courses[code]?.onlyF ? 2 : 1)];
};

export interface GridProblem {
  code: string;
  slot: GridPosition;
  message: string;
}

/** Courses on the grid that are in a term they cannot be taken in. */
export const findGridProblems = (plan: PlanCourses): GridProblem[] =>
  Object.entries(plan.coursesOnGrid).flatMap(([slot, code]) => {
    if (!code) return [];
    const message = explainTerm(code, slot.slice(0, 2) as YearTerm, plan);
    return message ? [{ code, slot: slot as GridPosition, message }] : [];
  });
