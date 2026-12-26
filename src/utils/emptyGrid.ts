import { CourseList, CoursesOnGrid, CoursesUsed, GridPositionBase, StudyTerm } from "../types/types";

const STANDARD_TERMS = ["3F", "3S", "4F", "4S"] as const;
export const FIFTH_TERMS = ["5F", "5S"] as const;
export const ALL_TERMS = [...STANDARD_TERMS, ...FIFTH_TERMS] as const;
// Keep XX at index 4 in layout strings, including older backups.
export const LAYOUT_TERMS = [...STANDARD_TERMS, "XX"] as const;
export const EXTENDED_LAYOUT_TERMS = [...LAYOUT_TERMS, ...FIFTH_TERMS] as const;
export const SLOTS = [1, 2, 3, 4, 5, 6] as const;

export const emptyGrid: CoursesOnGrid = {
  "3F.1": "", "3F.2": "", "3F.3": "", "3F.4": "", "3F.5": "", "3F.6": "",
  "3S.1": "", "3S.2": "", "3S.3": "", "3S.4": "", "3S.5": "", "3S.6": "",
  "4F.1": "", "4F.2": "", "4F.3": "", "4F.4": "", "4F.5": "", "4F.6": "",
  "4S.1": "", "4S.2": "", "4S.3": "", "4S.4": "", "4S.5": "", "4S.6": "",
  "XX.1": "", "XX.2": "", "XX.3": "", "XX.4": "", "XX.5": "", "XX.6": "",
};

// Year 5 belongs to the plan. Its slots are absent on a four-year grid,
// so saved grids and automatic placement both follow the selected length.
const fifthSlots = FIFTH_TERMS.flatMap((term) =>
  SLOTS.map((n) => `${term}.${n}` as const)
);
export const hasFifthYear = (grid: CoursesOnGrid) =>
  fifthSlots.some((slot) => slot in grid);

export const fifthYearFilled = (grid: CoursesOnGrid) =>
  fifthSlots.some((slot) => grid[slot]);

export const studyTerms = (grid: CoursesOnGrid): readonly StudyTerm[] =>
  hasFifthYear(grid) ? ALL_TERMS : STANDARD_TERMS;

export const withFifthYear = (grid: CoursesOnGrid, enabled = true): CoursesOnGrid => {
  if (!enabled && fifthYearFilled(grid)) return grid;
  const next = { ...grid };
  for (const slot of fifthSlots) {
    if (enabled) next[slot] ??= "";
    else delete next[slot];
  }
  return next;
};

// Restore missing slots and chronological insertion order for quick-add,
// even when a saved map arrives in a different order.
export const restoreGrid = (saved: CoursesOnGrid): CoursesOnGrid => ({
  ...(hasFifthYear(saved) ? withFifthYear(emptyGrid) : emptyGrid),
  ...saved,
});

/** Where each course is: "" for the ones that are not on the grid */
export const usedFromGrid = (courses: CourseList, grid: CoursesOnGrid): CoursesUsed => {
  const used: CoursesUsed = {};
  Object.keys(courses).forEach((code) => (used[code] = ""));
  (Object.keys(grid) as GridPositionBase[]).forEach((position) => {
    const code = grid[position];
    if (code && courses[code]) used[code] = position;
  });
  return used;
};

export const sixthFilled = (grid: CoursesOnGrid) =>
  EXTENDED_LAYOUT_TERMS.some((term) => grid[`${term}.6`]);
