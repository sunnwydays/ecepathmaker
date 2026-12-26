import mockCourses from "../../data/mockCourses";
import { magellanProfile } from "../../test-utils/magellanProfile";
import { CourseList } from "../../types/types";
import { emptyGrid } from "../emptyGrid";
import { importMagellan, MagellanImport } from "../importMagellan";

const load = (text: string, courses: CourseList = mockCourses) =>
  importMagellan(text, { courses, coursesOnGrid: emptyGrid });
// For profiles with courses for the grid
const run = (...args: Parameters<typeof load>) => load(...args) as MagellanImport | null;
const term = (result: ReturnType<typeof run>, name: string) =>
  Object.entries(result!.coursesOnGrid)
    .filter(([slot, code]) => slot.startsWith(name) && code)
    .map(([, code]) => code);
const list = (...lines: string[]) => ["Course List", ...lines, "Graduation Requirements"].join("\n");

describe("importMagellan", () => {
  it("places a whole profile, skipping core years and PEY", () => {
    const result = run(magellanProfile);
    expect(term(result, "XX")).toEqual(["HPS120"]);
    expect(term(result, "3F")).toEqual(["ECE302", "ECE344", "ECE345", "ECE361", "JRE420"]);
    expect(term(result, "3S")).toEqual(["ECE311", "ECE334", "ECE342", "ECE472"]);
    expect(term(result, "4F")).toEqual(["ECE421", "ECE454", "ECE496", "ECE552", "XYZ321"]);
    expect(term(result, "4S")).toEqual(["ECE497", "ECE419", "ECE532", "ECE568", "JRE410"]);
    expect(result!.years).toEqual({ third: 2026, fourth: 2027 });
    expect(result!.placed).toBe(20);
  });

  it("adds a course we do not list, with the name and kind Magellan gives it", () => {
    const result = run(magellanProfile);
    expect(result!.courses.XYZ321).toEqual({
      name: "A Course We Do Not List",
      isCS: true,
      isHSS: true,
    });
    expect(result!.warnings).toEqual([expect.stringContaining("XYZ321 is not in the course list")]);
  });

  it("keeps the student's own version of a course", () => {
    const own = { ...mockCourses.ECE302, name: "Mine", color: "abcdef" };
    expect(run(magellanProfile, { ...mockCourses, ECE302: own })!.courses.ECE302).toEqual(own);
  });

  it("marks the courses as entered for the session they came from", () => {
    const { entered } = run(magellanProfile)!;
    expect(entered).toMatchObject({ ECE302: "20269", ECE496: "20279", JRE410: "20281" });
    expect(entered).not.toHaveProperty("HPS120");
  });

  it("loads a course in a term it does not fit, for the grid to mark", () => {
    const result = run(list("20269\tECE302H1 F", "Probability", "20271\tECE454H1 S", "Systems"));
    expect(term(result, "3S")).toEqual(["ECE454"]);
  });

  it("keeps the usual PEY gap when only third year is planned", () => {
    expect(run(list("20269\tECE302H1 F", "Probability"))!.years).toEqual({ third: 2026, fourth: 2028 });
  });

  it("uses year 5 for a third study year", () => {
    const result = run(
      list("20269\tECE302H1 F", "A", "20279\tJRE410H1 F", "B", "20289\tECE454H1 F", "C")
    );
    expect(term(result, "5F")).toEqual(["ECE454"]);
    expect(result!.years).toEqual({ third: 2026, fourth: 2027, fifth: 2028 });
  });

  it("puts a summer course after the winter before it", () => {
    const result = run(
      list("20269\tECE302H1 F", "A", "20271\tECE311H1 S", "B", "20275\tJRE410H1 F", "C", "20289\tECE454H1 F", "D")
    );
    expect(term(result, "3S")).toEqual(["ECE311", "JRE410"]);
    expect(result!.years).toEqual({ third: 2026, fourth: 2028 });
    expect(result!.warnings).toEqual([expect.stringContaining("Summer 2027")]);
  });

  it("leaves out a repeated core course and says so", () => {
    const result = run(
      list("20249\tMAT290H1 F", "A", "20269\tECE302H1 F", "B", "ECE345H1 F", "C", "ECE231H1 F", "D")
    );
    expect(term(result, "3F")).toEqual(["ECE302", "ECE345"]);
    expect(result!.warnings).toEqual([expect.stringContaining("ECE231")]);
  });

  it("knows the core courses when only the course list is pasted", () => {
    const [, courseList] = /Session\n([^]*)Graduation Requirements/.exec(magellanProfile)!;
    const result = run(courseList.replace("20241\t", "20241\tAPS191H1 S\nIntroduction to Engineering\t"));
    expect(result!.placed).toBe(20);
    expect(result!.years).toEqual({ third: 2026, fourth: 2027 });
    expect(result!.warnings).toEqual([expect.stringContaining("XYZ321")]);
  });

  it("says when it leaves out a first-year course it does not know", () => {
    const result = run(
      list("20239\tMAT188H1 F", "A", "MAT186H1 F", "B", "XYZ100H1 F", "C", "20269\tECE302H1 F", "D")
    );
    expect(result!.placed).toBe(1);
    expect(result!.warnings).toEqual([expect.stringContaining("XYZ100 (Fall 2023)")]);
  });

  it("dates third year from a profile with only core courses", () => {
    const secondYear = list("20249\tMAT188H1 F", "A", "20259\tECE244H1 F", "B", "20261\tECE297H1 S", "C");
    expect(load(secondYear)).toEqual({ kind: "coreOnly", years: { third: 2026, fourth: 2028 } });
    const firstYear = list("20269\tMAT188H1 F", "A", "20271\tECE110H1 S", "B");
    expect(load(firstYear)).toEqual({ kind: "coreOnly", years: { third: 2028, fourth: 2030 } });
  });

  it("finds nothing in other text", () => {
    expect(run("")).toBeNull();
    expect(run("I want to take ECE302 in 2026")).toBeNull();
    expect(run("3F: ECE302, ECE345")).toBeNull();
  });
});
