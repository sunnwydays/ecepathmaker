import { courseUpdates, COURSE_DATA_VERSION } from "../courseUpdates";
import mockCourses from "../mockCourses";
import { applyCourseUpdates } from "../../utils/applyCourseUpdates";

describe("courseUpdates", () => {
  it("has strictly increasing versions starting at 1", () => {
    courseUpdates.forEach((update, i) => {
      expect(update.version).toBe(i + 1);
    });
    expect(COURSE_DATA_VERSION).toBe(courseUpdates.length);
  });

  it("only upserts codes that exist in mockCourses", () => {
    courseUpdates.forEach((update) => {
      (update.upsert ?? []).forEach((code) => {
        expect(mockCourses).toHaveProperty(code);
      });
    });
  });

  it("version 3 adds new courses and updates ECE461 for a version 2 user", () => {
    const { courses, coursesUsed } = applyCourseUpdates({
      courses: {
        ECE461: { ...mockCourses.ECE461, onlyF: undefined, onlyS: true },
      },
      coursesUsed: { ECE461: "" },
      version: 2,
    });
    expect(courses.ECE461.onlyF).toBe(true);
    expect(courses.ECE461.onlyS).toBeUndefined();
    expect(courses.ESC203).toEqual(mockCourses.ESC203);
    expect(coursesUsed.ESC203).toBe("");
  });
});
