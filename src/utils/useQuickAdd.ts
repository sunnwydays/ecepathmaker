import { GridPositionBase } from "../types/types";
import { useLayoutContext } from "../components/layout/Layout";
import { useNotify } from "../components/info/Notices";
import { explainTerm, whyNotYet } from "./gridProblems";
import { getYearTerm } from "./getYearTerm";
import { getTakeTerms } from "./courseStatus";
import { useAddToGrid } from "./useAddToGrid";

/**
 * Gives a function that puts a course on the grid without dragging: in the
 * slot that was clicked, or the earliest one that works. It says how that
 * went, and returns whether the course was added.
 */
export const useQuickAdd = (target: GridPositionBase | null) => {
  const { courses, coursesUsed, coursesOnGrid } = useLayoutContext();
  const notify = useNotify();
  const putOnGrid = useAddToGrid();

  return (code: string): boolean => {
    const slot = putOnGrid(code, target ?? undefined);
    if (slot) {
      notify({ success: true, message: `Added ${code} to ${getYearTerm(slot)}!` });
      return true;
    }
    const plan = { courses, coursesUsed, coursesOnGrid };
    const why = target ? explainTerm(code, getYearTerm(target), plan) : whyNotYet(code, plan);
    // Without a reason some terms do work, but they are full
    const terms = getTakeTerms(courses[code], coursesUsed, coursesOnGrid).join(", ");
    notify({ message: why ?? `No free slot for ${code} in ${terms}` });
    return false;
  };
};
