import { ValidYearTermsProps, ValidYearTerms, YearTerm } from "../types/types";
import { withoutCoreCourses } from "../data/coreCourses";
import { ALL_TERMS } from "./emptyGrid";
import { getYearTerm } from "./getYearTerm";

const order: readonly YearTerm[] = ["XX", ...ALL_TERMS];

export const getValidYearTerms = ({
  coursesOnGrid,
  coursesUsed,
  course,
}: ValidYearTermsProps): ValidYearTerms => {
  // Each requirement needs one of its alternatives. The latest requirement
  // determines the first possible term. XX precedes every study term.
  const earliest = (reqs: typeof course.preq, offset: number) =>
    withoutCoreCourses(reqs).reduce((start, req) => {
      const choices = [req].flat().map((code) => {
        const slot = coursesUsed[code];
        if (!slot || coursesOnGrid[slot] !== code) return Infinity;
        return order.indexOf(getYearTerm(slot)) + offset;
      });
      return Math.max(start, Math.min(...choices));
    }, 0);

  const start = Math.max(earliest(course.preq, 1), earliest(course.coreq, 0));
  const valid = { XX: true } as ValidYearTerms;
  for (const term of ALL_TERMS) {
    valid[term] = order.indexOf(term) >= start &&
      !(course.onlyF && term.endsWith("S")) &&
      !(course.onlyS && term.endsWith("F"));
  }
  return valid;
};
