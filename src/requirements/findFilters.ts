import { FilterState } from "../types/types";
import { Curriculum, EvaluationResult } from "./types";

// The filters that show courses for an unmet requirement
export const filtersFor = (
  id: string,
  curriculum: Curriculum,
  { groupCourses, results }: EvaluationResult
): Partial<FilterState> | null => {
  const all = curriculum.groups.map((g) => g.id);
  const withKernel = all.filter((g) => groupCourses[g].some((c) => c.kernel));
  const byArea = curriculum.designation.type === "derived";
  switch (id) {
    case "cs":
      return { isCS: true };
    case "hss":
      return { isHSS: true };
    case "sciMath":
      return { isSciMath: true };
    case "economics":
      return { searchTerm: "ECE472" };
    case "capstone":
      return { searchTerm: "capstone" };
    case "breadth":
      // Each kernel has to come from a new area
      return {
        isKernel: true,
        streams: byArea ? all.filter((g) => !withKernel.includes(g)) : [],
      };
    case "depth":
      return { streams: byArea && withKernel.length ? withKernel : all };
    case "techElectives":
      return { streams: all };
    case "courseCount":
      // Any course helps while some are missing; with too many there is nothing to find
      return results.some((r) => r.id === id && r.have < r.need) ? {} : null;
    default:
      return null;
  }
};
