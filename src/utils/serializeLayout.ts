import { CourseList, CoursesOnGrid } from "../types/types";
import { EXTENDED_LAYOUT_TERMS, hasFifthYear, LAYOUT_TERMS, SLOTS } from "./emptyGrid";
import { normalizeColor } from "./normalizeColor";

const serializeReqs = (label: string, reqs?: (string | string[])[]) => {
  if (!reqs?.length) return "";
  const parts = reqs.map((r) => (Array.isArray(r) ? r.join("|") : r));
  return label + parts.join(",");
};

const serializeCourse = (code: string, course: CourseList[string]): string => {
  let str = code + course.name + "%%";
  if (course.streams) str += course.streams.join("");
  if (course.kernel) str += "k";
  if (course.group && /^[ABC]$/.test(course.group)) str += course.group;
  if (course.onlyF) str += "f";
  else if (course.onlyS) str += "s";
  if (course.isHSS) str += "h";
  else if (course.isCS) str += "c";
  if (course.isSciMath) str += "m";
  if (course.isArtSci) str += "a";
  if (course.isExtra) str += "x";
  const color = normalizeColor(course.color);
  if (color) str += "#" + color;

  const hasPreq = course.preq?.length;
  const hasCoreq = course.coreq?.length;
  if (hasPreq) str += serializeReqs("p", course.preq);
  if (hasCoreq) str += serializeReqs(hasPreq ? "o" : "po", course.coreq);
  return str;
};

export const serializeLayout = (
  coursesOnGrid: CoursesOnGrid,
  courses: CourseList,
): string =>
  (hasFifthYear(coursesOnGrid) ? EXTENDED_LAYOUT_TERMS : LAYOUT_TERMS).map((term) => {
    const slots = SLOTS.map((slot) => {
      const code = coursesOnGrid[`${term}.${slot}`];
      return code && courses[code] ? serializeCourse(code, courses[code]) : "";
    });
    // Keep empty slots before the last course so positions survive a reload
    const last = slots.map((s) => s !== "").lastIndexOf(true);
    // Slots 1-4 are followed by $$. Slot 5 only is when slot 6 is used, so a
    // term without a sixth course is written as before the sixth slot existed.
    // Slot 6 has no trailer.
    const noTrailer = (i: number) =>
      i === SLOTS.length - 1 || (i === SLOTS.length - 2 && last === SLOTS.length - 2);
    return slots
      .slice(0, last + 1)
      .map((s, i) => (noTrailer(i) ? s : s + "$$"))
      .join("");
  }).join("@@");
