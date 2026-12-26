import { MagellanArea, magellanAreas, magellanCapstones } from "../data/magellanForm";
import { CourseList, CoursesOnGrid, StudyTerm } from "../types/types";
import { SLOTS, studyTerms } from "./emptyGrid";

/** The September start of each study year, allowing gaps for work terms. */
export interface StudyYears {
  third: number;
  fourth: number;
  fifth?: number;
}

/** A term as Magellan's dropdowns write it: the year, then 9 (fall) or 1 (winter). */
export const toSession = (term: StudyTerm, { third, fourth, fifth }: StudyYears): string => {
  const start = term[0] === "3" ? third : term[0] === "4" ? fourth : fifth ?? fourth + 1;
  return term[1] === "F" ? `${start}9` : `${start + 1}1`;
};

/** "Fall 2026", "Winter 2027" */
export const sessionLabel = (session: string): string =>
  `${session.endsWith("9") ? "Fall" : "Winter"} ${session.slice(0, 4)}`;

/** Magellan is filled in ahead of September, so third year starts at the next one. */
export const defaultYears = (today = new Date()): StudyYears => {
  const third = today.getFullYear() + (today.getMonth() >= 8 ? 1 : 0);
  // Most students do PEY between third and fourth year
  return { third, fourth: third + 2 };
};

const YEARS_KEY = "magellanYears";
const EXTENDED_YEARS_KEY = "magellanYearsExtended";
export const MAX_GAP = 3;

const validGap = (start: number, next: number) =>
  Number.isInteger(next) && next > start && next <= start + MAX_GAP;

/** The years picked so far. A plan with Year 5 keeps its own, as its gaps differ. */
export interface SavedYears {
  usual?: StudyYears;
  extended?: StudyYears;
}

const isValid = (years: StudyYears | undefined, extended: boolean): years is StudyYears =>
  !!years && Number.isInteger(years.third) && validGap(years.third, years.fourth) &&
  (!extended || validGap(years.fourth, years.fifth ?? NaN));

/** The picked years, or the usual ones */
export const yearsFor = (saved: SavedYears, extended: boolean): StudyYears => {
  const picked = extended ? saved.extended : saved.usual;
  if (isValid(picked, extended)) return picked;
  if (!extended) return defaultYears();
  const { third } = yearsFor(saved, false);
  return { third, fourth: third + 1, fifth: third + 2 };
};

const readJson = <T>(key: string): T | undefined => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
};

export const readYears = (): SavedYears => ({
  usual: readJson(YEARS_KEY),
  extended: readJson(EXTENDED_YEARS_KEY),
});

export const storeYears = ({ usual, extended }: SavedYears) => {
  if (usual) localStorage.setItem(YEARS_KEY, JSON.stringify(usual));
  if (extended) localStorage.setItem(EXTENDED_YEARS_KEY, JSON.stringify(extended));
};

/**
 * The courses already entered in Magellan, with the session each was entered
 * for: moving a course to another term unticks it.
 */
export type Entered = Record<string, string>;
const ENTERED_KEY = "magellanEntered";

export const readEntered = (): Entered => readJson(ENTERED_KEY) ?? {};

export const storeEntered = (entered: Entered) =>
  localStorage.setItem(ENTERED_KEY, JSON.stringify(entered));

/** Which courses the Magellan view shows, once the user has picked */
export const SHOW_KEY = "magellanShow";

/**
 * What differs between the courses to enter and what Magellan has: courses
 * entered for another session (with the one Magellan has), and courses entered
 * that are no longer planned.
 */
export const magellanChanges = (toEnter: [string, string][], entered: Entered) => {
  const planned = new Map(toEnter);
  const moved: Record<string, string> = {};
  for (const [code, session] of planned) {
    if (entered[code] && entered[code] !== session) moved[code] = entered[code];
  }
  // Magellan lists a capstone once, under its first half
  const removed = Object.entries(entered).filter(
    ([code]) => !planned.has(code) && !magellanCapstones.some(([, second]) => second === code)
  );
  return { moved, removed };
};

export interface TypedCourse {
  code: string;
  name: string;
  session: string;
  // AAA000, CST000, HSS000: stands for a course that is not chosen yet
  placeholder: boolean;
}

export interface MagellanForm {
  // Session of every course that has a row in the area tables
  sessions: Record<string, string>;
  economics?: string;
  capstone?: { code: string; session: string };
  // The boxes where a code is typed in. A list can be longer than the number
  // of boxes Magellan has.
  otherDepartment: TypedCourse[];
  freeElective: TypedCourse[];
  hssCs: TypedCourse[];
}

/** How many boxes Magellan has for each kind of typed-in course */
export const BOXES = { otherDepartment: 1, freeElective: 1, hssCs: 4 };

const tableCodes = new Set(
  magellanAreas.flatMap(({ kernels, others }) => [
    ...kernels.F, ...kernels.S, ...others.F, ...others.S,
  ])
);
const capstoneCodes = new Set(magellanCapstones.flat());

// Course prefixes of the other engineering departments
const ENGINEERING =
  /^(AER|APS|BME|CHE|CIV|CME|ESC|FOR|MIE|MIN|MSE|ROB)/;

export interface AreaCourse {
  code: string;
  // The column to look in. The session's own term, unless Magellan only lists
  // the course in the other one.
  column: "F" | "S";
  session: string;
  kernel: boolean;
}

/** The planned courses of one area, each once, in Magellan's order. */
export const plannedInArea = (
  { kernels, others }: MagellanArea,
  sessions: Record<string, string>
): AreaCourse[] =>
  [kernels, others].flatMap((block) =>
    [...new Set([...block.F, ...block.S])]
      .filter((code) => sessions[code])
      .sort()
      .map((code) => {
        const session = sessions[code];
        const term = session.endsWith("9") ? "F" : "S";
        const other = term === "F" ? "S" : "F";
        return {
          code,
          column: block[term].includes(code) ? term : other,
          session,
          kernel: block === kernels,
        };
      })
  );

/**
 * Sorts the courses on the grid into the parts of Magellan's edit form.
 * Courses in the XX row were taken before third year, so Magellan already has
 * them and they are left out.
 */
export const buildMagellanForm = (
  coursesOnGrid: CoursesOnGrid,
  courses: CourseList,
  years: StudyYears
): MagellanForm => {
  const form: MagellanForm = {
    sessions: {},
    otherDepartment: [],
    freeElective: [],
    hssCs: [],
  };
  const typed: TypedCourse[] = [];

  for (const term of studyTerms(coursesOnGrid)) {
    const session = toSession(term, years);
    for (const slot of SLOTS) {
      const code = coursesOnGrid[`${term}.${slot}`];
      if (!code || !courses[code]) continue;

      if (tableCodes.has(code)) {
        form.sessions[code] = session;
      } else if (code === "ECE472") {
        form.economics = session;
      } else if (capstoneCodes.has(code)) {
        // Terms go in order, so the first half found is when it starts
        const pair = magellanCapstones.find((halves) => halves.includes(code))!;
        form.capstone ??= { code: pair[0], session };
      } else {
        typed.push({
          code,
          name: courses[code].name,
          session,
          placeholder: code.endsWith("000"),
        });
      }
    }
  }

  // Courses for degree credit get the boxes before extra (EXT) ones
  const isExtra = ({ code }: TypedCourse) => Number(Boolean(courses[code].isExtra));
  typed.sort((a, b) => isExtra(a) - isExtra(b));

  for (const course of typed) {
    const { isCS, isHSS } = courses[course.code];
    // A free elective can be anything, so it takes what the other boxes cannot
    if ((isCS || isHSS) && form.hssCs.length < BOXES.hssCs) {
      form.hssCs.push(course);
    } else if (
      !isCS && !isHSS &&
      ENGINEERING.test(course.code) &&
      form.otherDepartment.length < BOXES.otherDepartment
    ) {
      form.otherDepartment.push(course);
    } else {
      form.freeElective.push(course);
    }
  }
  return form;
};
