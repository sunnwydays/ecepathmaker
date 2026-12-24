import { CourseList, CoursesOnGrid, CoursesUsed, GridPosition } from "../../types/types";
import { emptyGrid } from "../emptyGrid";
import { explainTerm, findGridProblems } from "../gridProblems";

const courses: CourseList = {
  FAL100: { name: "Fall", onlyF: true },
  WIN100: { name: "Winter", onlyS: true },
  AAA100: { name: "Base" },
  BBB100: { name: "Needs A", preq: ["AAA100"] },
  CCC100: { name: "Needs A or X", preq: [["AAA100", "XXX100"]] },
  DDD100: { name: "With A", coreq: ["AAA100"] },
  EEE100: { name: "Needs a core course", preq: ["ECE244"] },
};

const plan = (slots: Partial<Record<GridPosition, string>>) => {
  const coursesUsed: CoursesUsed = {};
  Object.keys(courses).forEach((code) => (coursesUsed[code] = ""));
  Object.entries(slots).forEach(([slot, code]) => (coursesUsed[code] = slot as GridPosition));
  return { courses, coursesUsed, coursesOnGrid: { ...emptyGrid, ...slots } as CoursesOnGrid };
};

describe("explainTerm", () => {
  it("says which term a course is offered in", () => {
    expect(explainTerm("FAL100", "3S", plan({}))).toBe("FAL100 is fall only");
    expect(explainTerm("WIN100", "4F", plan({}))).toBe("WIN100 is winter only");
    expect(explainTerm("FAL100", "3F", plan({}))).toBeNull();
  });

  it("names the missing prerequisites and corequisites", () => {
    expect(explainTerm("BBB100", "3S", plan({}))).toBe("BBB100 needs AAA100 first");
    expect(explainTerm("CCC100", "3S", plan({}))).toBe("CCC100 needs AAA100 or XXX100 first");
    expect(explainTerm("DDD100", "3S", plan({}))).toBe(
      "DDD100 needs AAA100 in the same term or earlier"
    );
  });

  it("says when a course is too early", () => {
    expect(explainTerm("BBB100", "3S", plan({ "3S.1": "AAA100" }))).toBe(
      "BBB100 must come after AAA100 (3S)"
    );
    expect(explainTerm("DDD100", "3F", plan({ "3S.1": "AAA100" }))).toBe(
      "DDD100 must come with or after AAA100 (3S)"
    );
  });

  it("treats first- and second-year courses as taken", () => {
    expect(explainTerm("EEE100", "3F", plan({}))).toBeNull();
  });
});

describe("findGridProblems", () => {
  it("lists only the misplaced courses", () => {
    const problems = findGridProblems(
      plan({ "3F.1": "AAA100", "3F.2": "BBB100", "3S.1": "CCC100", "XX.1": "WIN100" })
    );
    expect(problems.map((p) => [p.code, p.slot])).toEqual([["BBB100", "3F.2"]]);
  });

  it("flags a course whose prerequisite has left the grid", () => {
    expect(findGridProblems(plan({ "3S.1": "BBB100" }))[0].message).toBe(
      "BBB100 needs AAA100 first"
    );
  });
});
