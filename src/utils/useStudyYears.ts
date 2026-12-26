import { useMemo } from "react";
import { useLayoutContext } from "../components/layout/Layout";
import { hasFifthYear } from "./emptyGrid";
import { StudyYears, yearsFor } from "./magellan";

/** The study years of the current grid. Year 5 plans keep their own. */
export const useStudyYears = () => {
  const { coursesOnGrid, magellanYears, setMagellanYears } = useLayoutContext();
  const extended = hasFifthYear(coursesOnGrid);
  const years = useMemo(() => yearsFor(magellanYears, extended), [magellanYears, extended]);
  const setYears = (next: StudyYears) =>
    setMagellanYears((prev) => ({ ...prev, [extended ? "extended" : "usual"]: next }));
  return { years, setYears, extended };
};
