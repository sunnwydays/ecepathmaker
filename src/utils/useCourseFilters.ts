import { Dispatch, SetStateAction, useEffect, useState } from "react";
import { filtersFor } from "../requirements/findFilters";
import { Curriculum, EvaluationResult } from "../requirements/types";
import { FilterState } from "../types/types";
import { defaultFilters } from "./defaultFilters";

/**
 * The filters of the course list. They are set by hand, or follow a
 * requirement: then the list keeps showing what still helps as the plan grows.
 */
export const useCourseFilters = (curriculum: Curriculum, result: EvaluationResult) => {
  const [manual, setManual] = useState<FilterState>({ ...defaultFilters });
  const [picked, setPicked] = useState<string | null>(null);

  const wanted = picked && filtersFor(picked, curriculum, result);
  // Any course helps with the course count, so then there is nothing to narrow down
  const following = wanted && Object.keys(wanted).length ? wanted : null;
  const filters: FilterState = following
    ? { ...defaultFilters, searchTerm: manual.searchTerm, ...following }
    : manual;

  const setFilters: Dispatch<SetStateAction<FilterState>> = (update) => {
    const next = typeof update === "function" ? update(filters) : update;
    // Typing searches within the requirement; any other change takes over
    const onlySearch = (Object.keys(next) as (keyof FilterState)[]).every(
      (key) => key === "searchTerm" || next[key] === filters[key]
    );
    if (!following || following.searchTerm !== undefined || !onlySearch) setPicked(null);
    setManual(next);
  };

  /** Shows what helps with a requirement, or everything again (null) */
  const pickRequirement = (id: string | null) => {
    setManual({ ...defaultFilters });
    setPicked(id);
  };

  // Area ids differ between curricula, so what was filtered cannot carry over
  useEffect(() => {
    setPicked(null);
    setManual((prev) => (prev.streams.length ? { ...prev, streams: [] } : prev));
  }, [curriculum.id]);

  return { filters, setFilters, requirement: following ? picked : null, pickRequirement };
};
