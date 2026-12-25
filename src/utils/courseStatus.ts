import {
  CourseList,
  CoursesOnGrid,
  CoursesUsed,
  GridPosition,
  YearTerm,
} from "../types/types";
import { studyTerms } from "./emptyGrid";
import { coreCourses } from "../data/coreCourses";
import { getValidYearTerms } from "./getValidYearTerms";

export type CourseStatus =
  | { kind: "onGrid"; slot: GridPosition }
  | { kind: "canTake"; from: YearTerm }
  | { kind: "missing" }
  | { kind: "taken" } // a first- or second-year course
  | { kind: "external" }; // not in the course list

// Eligible study terms on this grid, earliest first.
export const getTakeTerms = (
  course: CourseList[string],
  coursesUsed: CoursesUsed,
  coursesOnGrid: CoursesOnGrid
): YearTerm[] => {
  const valid = getValidYearTerms({ coursesOnGrid, coursesUsed, course });
  return studyTerms(coursesOnGrid).filter((term) => valid[term]);
};

// Where a course stands for the user's current grid. Uses the same rules as
// the Maker, so the explorer and the Maker agree.
export const getCourseStatus = (
  code: string,
  courses: CourseList,
  coursesUsed: CoursesUsed,
  coursesOnGrid: CoursesOnGrid
): CourseStatus => {
  const slot = coursesUsed[code];
  if (slot) return { kind: "onGrid", slot };
  if (coreCourses.has(code)) return { kind: "taken" };
  const course = courses[code];
  if (!course) return { kind: "external" };

  const [from] = getTakeTerms(course, coursesUsed, coursesOnGrid);
  return from ? { kind: "canTake", from } : { kind: "missing" };
};

// Short text for a status, or null when there is nothing to say
export const describeStatus = (status: CourseStatus): string | null => {
  switch (status.kind) {
    case "onGrid":
      return `In ${status.slot.split(".")[0]} on your grid`;
    case "canTake":
      return `Can take from ${status.from}`;
    case "missing":
      return "Missing prerequisites";
    case "taken":
      return "Already taken";
    default:
      return null;
  }
};
