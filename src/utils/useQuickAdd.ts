import { Dispatch, SetStateAction } from "react";
import { FilterState } from "../types/types";
import { useCurriculum, useLayoutContext } from "../components/layout/Layout";
import { filterCourses } from "./filterCourses";
import { explainTerm } from "./gridProblems";
import { studyTerms } from "./emptyGrid";
import { getTakeTerms } from "./courseStatus";
import { useAddToGrid } from "./useAddToGrid";

export interface Notice {
  message: string;
  success: boolean;
}

/** Adds courses to the earliest valid slot, without dragging. */
export const useQuickAdd = (
  filters: FilterState,
  setFilters: Dispatch<SetStateAction<FilterState>>
) => {
  const curriculum = useCurriculum();
  const { courses, coursesUsed, coursesOnGrid } = useLayoutContext();
  const putCourseOnAvailable = useAddToGrid();

  const add = (code: string): Notice => {
    const slot = putCourseOnAvailable(code);
    if (slot) return { success: true, message: `Added ${code} to ${slot.split(".")[0]}!` };

    // Either no term works, or the ones that do are full
    const terms = getTakeTerms(courses[code], coursesUsed, coursesOnGrid);
    if (terms.length) {
      return { success: false, message: `No free slot for ${code} in ${terms.join(", ")}` };
    }
    const { onlyF } = courses[code];
    const termsOnGrid = studyTerms(coursesOnGrid);
    const lastTerm = termsOnGrid[termsOnGrid.length - (onlyF ? 2 : 1)];
    const why = explainTerm(code, lastTerm, { courses, coursesUsed, coursesOnGrid });
    return { success: false, message: why ?? `No valid slots for ${code}` };
  };

  // If only one unused course passes the filters, add that one
  const addOnlyMatch = (): Notice => {
    const matches = Object.keys(coursesUsed).filter(
      (code) =>
        !coursesUsed[code] && filterCourses(filters, code, courses[code], curriculum)
    );
    if (matches.length > 1) {
      return {
        success: true,
        message: "Narrow it down to one course, then press Enter to add it",
      };
    }
    if (!matches.length) {
      return {
        success: false,
        message: filters.searchTerm
          ? `No unused courses match "${filters.searchTerm}"`
          : "No unused courses match the filter",
      };
    }
    const notice = add(matches[0]);
    if (notice.success) setFilters((prev) => ({ ...prev, searchTerm: "" }));
    return notice;
  };

  return { add, addOnlyMatch };
};
