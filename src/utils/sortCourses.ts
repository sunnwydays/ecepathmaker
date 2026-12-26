import { CourseList } from "../types/types";
import { getMembership, hasFlag } from "../requirements/evaluate";
import { Curriculum } from "../requirements/types";

/**
 * The course codes in the order of the course list: by area, kernels first in
 * each. Then the courses without an area: science/math, CS, HSS, the rest.
 */
export const sortCourses = (curriculum: Curriculum, courses: CourseList): string[] => {
  const ranked = Object.entries(courses).map(([code, course]) => {
    const { groups, kernel } = getMembership(curriculum, code, course);
    const areas = groups
      .map((id) => curriculum.groups.findIndex((g) => g.id === id))
      .filter((i) => i >= 0);
    const rank = [
      areas.length ? Math.min(...areas) : curriculum.groups.length,
      kernel ? 0 : 1,
      hasFlag(curriculum, "isSciMath", code, course) ? 0 : course.isHSS ? 2 : course.isCS ? 1 : 3,
    ];
    return { code, rank };
  });

  return ranked
    .sort((a, b) => {
      const first = a.rank.findIndex((value, i) => value !== b.rank[i]);
      return first < 0 ? a.code.localeCompare(b.code) : a.rank[first] - b.rank[first];
    })
    .map(({ code }) => code);
};
