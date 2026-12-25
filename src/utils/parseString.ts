import {
  CourseList,
  CourseCardPropsWithoutCode,
  CoursesUsed,
  ParseString,
} from "../types/types";
import { addDependencies } from "./addDependencies";
import { emptyGrid, EXTENDED_LAYOUT_TERMS, LAYOUT_TERMS, SLOTS, withFifthYear } from "./emptyGrid";
import { normalizeColor } from "./normalizeColor";
import { validateCourseCode, validateCourseName } from "./validateCourse";
import { UniqueIdentifier } from "@dnd-kit/core";

/**
 * Reads the colour that starts at options[i] === "#". Returns the colour
 * ("" if none) and the index of the last character it consumed.
 * 6+ hex digits: first 6 (as always). Exactly 3: expanded to 6. Else: none.
 */
const readColor = (
  options: string,
  i: number,
): { color: string; end: number } => {
  let start = i + 1;
  if (options[start] === "#") start++;
  const run = /^[0-9a-f]*/i.exec(options.substring(start))![0];
  if (run.length >= 6) return { color: run.substring(0, 6), end: start + 5 };
  if (run.length === 3) {
    return { color: normalizeColor(run), end: start + 2 };
  }
  return { color: "", end: start + run.length - 1 };
};

export const isValidString = (str: string): boolean => {
  str = str.trim();
  // Check empty string
  if (!str) return true;

  // Split into terms
  const terms = str.split("@@");
  if (terms.length > LAYOUT_TERMS.length && terms.length !== EXTENDED_LAYOUT_TERMS.length) return false;

  const validOptionChars = new Set([
    "f", "s",
    "1", "2", "3", "4", "5", "6", "k",
    "c", "h", "m", "a", "x",
    "A", "B", "C",
  ]);

  return terms.every((term) => {
    // Check each term
    const courses = term.split("$$");
    if (courses.length > SLOTS.length) return false;

    return courses.every((course) => {
      if (!course) return true; // Empty slots are allowed

      // Check course format
      const parts = course.split("%%");

      // No options or prerequisites
      if (parts.length === 1) {
        const [codeAndName] = parts;
        if (
          codeAndName.length < 6 ||
          !validateCourseCode(codeAndName.substring(0, 6)) ||
          !validateCourseName(codeAndName.substring(6))
        )
          return false;
        return true;
      }
      if (parts.length !== 2) return false;

      const [codeAndName, optionsWithPreq] = parts;
      if (
        codeAndName.length < 6 ||
        !validateCourseCode(codeAndName.substring(0, 6)) ||
        !validateCourseName(codeAndName.substring(6))
      )
        return false;

      if (!optionsWithPreq) return true;

      const [options, preq] = optionsWithPreq.split("p");

      // Validate options
      for (let i = 0; i < options.length; i++) {
        const char = options[i];
        if (!validOptionChars.has(char)) {
          if (char !== "#") return false;
          i = readColor(options, i).end;
        }
      }

      // Validate preq
      if (preq) {
        const prereqs = preq
          .split(",")
          .flatMap((p) => p.split("|").map((p) => p.trim()));
        prereqs.forEach((prereq) => {
          return prereq.length === 6;
        });
      }
      return true;
    });
  });
};

export const parseString = (str: string): ParseString => {
  str = str.trim();
  const terms = str.split("@@");
  const courses: CourseList = {};
  const extended = terms.length === EXTENDED_LAYOUT_TERMS.length;
  const termMap = extended ? EXTENDED_LAYOUT_TERMS : LAYOUT_TERMS;
  const coursesOnGrid = extended ? withFifthYear(emptyGrid) : { ...emptyGrid };

  const coursesUsed: CoursesUsed = {};
  const dependencies: Map<UniqueIdentifier, Set<UniqueIdentifier>> = new Map();

  terms.forEach((term, termIndex) => {
    if (termIndex >= termMap.length) return;
    const coursesInTerm = term.split("$$");
    coursesInTerm.forEach((courseStr, slotIndex) => {
      if (!courseStr || slotIndex >= SLOTS.length) return;

      const [codeAndName, optionsWithPreq] = courseStr.split("%%");
      const code = codeAndName.substring(0, 6);
      const name = codeAndName.substring(6);

      const course: CourseCardPropsWithoutCode = {
        name,
        preq: [],
        color: "",
        streams: [],
        isCS: false,
        isHSS: false,
        isArtSci: false,
      };

      if (optionsWithPreq) {
        const [options, coAndPreq] = optionsWithPreq.split("p");

        // Parse options
        if (options)
          for (let i = 0; i < options.length; i++) {
            switch (options[i]) {
              case "f":
                course.onlyF = true;
                break;
              case "s":
                course.onlyS = true;
                break;
              case "1":
              case "2":
              case "3":
              case "4":
              case "5":
              case "6":
                course.streams?.push(Number(options[i]));
                break;
              case "k":
                course.kernel = true;
                break;
              case "A":
              case "B":
              case "C":
                course.group = options[i];
                break;
              case "c":
                course.isCS = true;
                break;
              case "h":
                course.isHSS = true;
                course.isCS = true;
                break;
              case "m":
                course.isSciMath = true;
                break;
              case "a":
                course.isArtSci = true;
                break;
              case "x":
                course.isExtra = true;
                break;
              case "#": {
                const { color, end } = readColor(options, i);
                course.color = color;
                i = end;
                break;
              }
            }
          }

        // Parse prerequisites
        if (coAndPreq) {
          const [preq, coreq] = coAndPreq.split("o");

          const splitPreq = (prereq: string) => {
            const andPrereqs = prereq.split(",").map((andGroup) => {
                // For each AND group, check if it has OR conditions
              if (andGroup.includes("|")) {
                return andGroup.split("|").map((p) => p.trim().toUpperCase());
              }
              return andGroup.trim();
            });
            return andPrereqs;
          }

          if (preq) course.preq = splitPreq(preq);
          if (coreq) course.coreq = splitPreq(coreq);
        }
      }

      courses[code] = course;
      const position = `${termMap[termIndex]}.${SLOTS[slotIndex]}` as const;
      coursesOnGrid[position] = code;
      coursesUsed[code] = position;

      addDependencies({code, courses, dependencies});
    });
  });

  return { courses, coursesOnGrid, coursesUsed, dependencies };
};
