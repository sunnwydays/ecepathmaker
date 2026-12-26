import { coreCourses } from "../data/coreCourses";
import { magellanCapstones } from "../data/magellanForm";
import mockCourses from "../data/mockCourses";
import {
  CourseCardPropsWithoutCode,
  CourseList,
  CoursesOnGrid,
  StudyTerm,
} from "../types/types";
import { ALL_TERMS, emptyGrid } from "./emptyGrid";
import { clearExtra } from "./extraCourses";
import { sessionLabel, StudyYears, toSession } from "./magellan";
import { applyPlan, ApplyPlanResult } from "./planner/applyPlan";
import { PlanTerm, PlanTerms } from "./planner/parsePlan";

export interface ProfileCourse {
  code: string;
  name: string;
  // As Magellan writes it: the year, then 9 (fall), 1 (winter) or 5 (summer)
  session: string;
}

export interface MagellanProfile {
  courses: ProfileCourse[];
  // First- and second-year core courses, with the student's own substitutions
  core: Set<string>;
  // What Magellan counts each upper-year course as
  tags: Record<string, Partial<CourseCardPropsWithoutCode>>;
}

// "20269", or "ECE302H1 F". Requirements and prose also name courses, but
// only the course list has a term letter after the code.
const TOKEN = /(?:^|\D)(20\d{2}[159])(?!\d)|([A-Z]{3}\d{3})[HY]\d\s+[FSY](?![A-Za-z])/g;
const CODE = /([A-Z]{3}\d{3})[HY]\d(?:\s*\((\w+)\))?/g;

// Core courses under another code: the summer and fall calculus that stand in
// for MAT186 and MAT187 (Magellan shows APS162 as APS062), and each
// department's pass/fail first-year seminar.
const CORE_VARIANT = /^(APS(062|162|163)|(APS|CHE|CIV|ECE|MIE|MIN|MSE)191)$/;

/** The part of the text between two headings, or "" without the first one */
const section = (text: string, start: string, end: string) => {
  const from = text.indexOf(start);
  if (from < 0) return "";
  const to = text.indexOf(end, from);
  return text.slice(from + start.length, to < 0 ? undefined : to);
};

// The name follows the code on its own line. The separators of a layout
// string cannot be part of a name.
const readName = (text: string) =>
  (text.trim().split(/[\r\n\t]/)[0] ?? "").replace(/%%|\$\$|@@/g, " ").trim();

/** Reads Magellan's View Profile page, copied as a whole or only the course list. */
export const parseMagellanProfile = (text: string): MagellanProfile => {
  const list =
    section(text, "Course List", "Graduation Requirements") ||
    text.split("Graduation Requirements")[0];

  const courses: ProfileCourse[] = [];
  const tokens = [...list.matchAll(TOKEN)];
  let session = "";
  tokens.forEach((token, i) => {
    if (token[1]) {
      session = token[1];
    } else if (session) {
      const name = readName(list.slice(token.index! + token[0].length, tokens[i + 1]?.index));
      courses.push({ code: token[2], name, session });
    }
  });

  const core = new Set(coreCourses);
  for (const [, code] of section(text, "Core Year Courses", "Upper Year Courses").matchAll(CODE)) {
    core.add(code);
  }

  const tags: MagellanProfile["tags"] = {};
  for (const line of section(text, "Upper Year Courses", "CEAB Requirements").split(/\r?\n/)) {
    const area = /^\s*Area (\d)/.exec(line)?.[1];
    for (const [, code, kind] of line.matchAll(CODE)) {
      tags[code] = {
        ...(area && { streams: [Number(area)] }),
        ...(/^\s*Science/.test(line) && { isSciMath: true }),
        // Every HSS course also counts as CS
        ...((kind === "HSS" || kind === "CS") && { isCS: true }),
        ...(kind === "HSS" && { isHSS: true }),
      };
    }
  }
  return { courses, core, tags };
};

export interface MagellanImport extends ApplyPlanResult {
  kind: "plan";
  courses: CourseList;
  years: StudyYears;
  // The session of every placed course, as the Magellan view will show it
  entered: Record<string, string>;
}

/** A profile from before third year: nothing for the grid, but it dates the years */
export interface CoreOnlyImport {
  kind: "coreOnly";
  years: StudyYears;
}

/** The September a session's study year began in */
const studyYear = (session: string) =>
  Number(session.slice(0, 4)) - (session.endsWith("9") ? 0 : 1);
const isSummer = (session: string) => session.endsWith("5");
const isPey = (code: string) => code.startsWith("PEY");
const describe = (session: string) =>
  isSummer(session) ? `Summer ${session.slice(0, 4)}` : sessionLabel(session);

/**
 * Puts a pasted Magellan profile on an empty grid. Magellan only has calendar
 * sessions, so third year is the first year with more upper-year than core
 * courses, and years without courses (PEY) are skipped. Returns null when no
 * course is recognised.
 */
export const importMagellan = (
  text: string,
  current: { courses: CourseList; coursesOnGrid: CoursesOnGrid }
): MagellanImport | CoreOnlyImport | null => {
  const profile = parseMagellanProfile(text);
  const listed = profile.courses.filter(({ code }) => !isPey(code));
  const isCore = (code: string) =>
    (profile.core.has(code) || CORE_VARIANT.test(code)) && !mockCourses[code];

  const balance = new Map<number, number>();
  for (const { code, session } of listed) {
    if (isSummer(session)) continue;
    const year = studyYear(session);
    balance.set(year, (balance.get(year) ?? 0) + (isCore(code) ? -1 : 1));
  }
  const active = [...balance.keys()].sort();
  const third = active.find((year) => balance.get(year)! > 0);
  const upper = third === undefined ? [] : active.filter((year) => year >= third);

  const courses = { ...current.courses };
  const plan: PlanTerms = {};
  const summer: [PlanTerm, string][] = [];
  const notes: string[] = [];
  const seen = new Set<string>();

  const put = (term: PlanTerm, code: string) => (plan[term] ??= []).push(code);
  /** Makes sure a course has a card. False when it is not a degree course. */
  const known = ({ code, name }: ProfileCourse, inUpperYear: boolean) => {
    if (courses[code]) return true;
    if (mockCourses[code]) {
      courses[code] = mockCourses[code];
      return true;
    }
    if (!inUpperYear && !profile.tags[code]) return false;
    courses[code] = { name: name || code, ...profile.tags[code] };
    notes.push(`${code} is not in the course list, so it was added as a custom course. Check its details`);
    return true;
  };

  for (const course of listed) {
    const { code, session } = course;
    if (isCore(code)) {
      if (third !== undefined && studyYear(session) >= third && !seen.has(code)) {
        notes.push(`${code} is a first- or second-year core course, so it is not on the grid`);
      }
      seen.add(code);
      continue;
    }

    // The last study year that has started, so a summer belongs to the year before it
    const index = upper.filter((year) => year <= studyYear(session)).length - 1;
    if (index > 2) {
      notes.push(`${code} (${describe(session)}) is after fifth year, so it was left out`);
      continue;
    }
    const year = index + 3;
    const term: PlanTerm =
      index < 0 ? "XX" : (`${year}${session.endsWith("9") ? "F" : "S"}` as StudyTerm);

    // A full-year course is listed in both terms. Ours has a card per half.
    const capstone = magellanCapstones.find(([first]) => first === code);
    if (capstone && term !== "XX") {
      const half = seen.has(code) ? 1 : 0;
      if (half && seen.has(capstone[1])) continue;
      const card = capstone[half];
      courses[card] ??= mockCourses[card];
      put(term, card);
      seen.add(card);
      continue;
    }
    if (seen.has(code)) continue;
    seen.add(code);

    if (!known(course, index >= 0)) {
      notes.push(`${code} (${describe(session)}) is not in the course list, so it was left out. If it counts toward your degree, add it as a custom course`);
    } else if (isSummer(session) && index >= 0) {
      summer.push([term, code]);
      notes.push(`${code} is a ${describe(session)} course. The grid has no summer, so it is in ${term}`);
    } else {
      put(term, code);
    }
  }
  // Summer courses take what the term has left
  summer.forEach(([term, code]) => put(term, code));

  // Only core courses were listed, if any
  if (!Object.keys(plan).length) {
    if (!listed.length) return null;
    const last = Math.max(...listed.map(({ session }) => studyYear(session)));
    const secondYear = listed.some(
      ({ code, session }) => studyYear(session) === last && code[3] === "2"
    );
    const next = last + (secondYear ? 1 : 2);
    return { kind: "coreOnly", years: { third: next, fourth: next + 2 } };
  }

  // A year still to come is after PEY, unless PEY is already behind
  const pey = profile.courses.filter(({ code }) => isPey(code)).map(({ session }) => studyYear(session));
  const start = third ?? Math.max(...listed.map(({ session }) => studyYear(session))) + 1;
  const fourth = upper[1] ?? (pey.some((year) => year < start) ? start + 1 : start + 2);
  const years: StudyYears = { third: start, fourth };
  if (plan["5F"] || plan["5S"]) years.fifth = upper[2];

  const applied = applyPlan({ plan, courses, coursesOnGrid: emptyGrid, keepInvalid: true });
  const onGrid = new Set(Object.values(applied.coursesOnGrid));

  const entered: Record<string, string> = {};
  ALL_TERMS.forEach((term) =>
    plan[term]?.forEach((code) => {
      if (onGrid.has(code)) entered[code] = toSession(term, years);
    })
  );

  return {
    kind: "plan",
    ...applied,
    warnings: [...notes, ...applied.warnings],
    // A course that left the grid must not keep its extra flag
    courses: clearExtra(courses, Object.keys(courses).filter((code) => !onGrid.has(code))),
    years,
    entered,
  };
};
