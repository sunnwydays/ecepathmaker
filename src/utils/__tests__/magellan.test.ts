import mockCourses from "../../data/mockCourses";
import { magellanAreas, magellanOnlyNames } from "../../data/magellanForm";
import { CourseList, CoursesOnGrid } from "../../types/types";
import { emptyGrid } from "../emptyGrid";
import {
  buildMagellanForm,
  defaultYears,
  magellanChanges,
  plannedInArea,
  sessionLabel,
  toSession,
} from "../magellan";

const years = { third: 2026, fourth: 2027 };
const build = (grid: Partial<CoursesOnGrid>, extra: CourseList = {}) =>
  buildMagellanForm({ ...emptyGrid, ...grid }, { ...mockCourses, ...extra }, years);

describe("sessions", () => {
  it("writes fall as 9 and winter as 1 of the next year", () => {
    expect(toSession("3F", years)).toBe("20269");
    expect(toSession("3S", years)).toBe("20271");
    expect(toSession("4F", years)).toBe("20279");
    expect(toSession("4S", years)).toBe("20281");
  });

  it("leaves a gap when fourth year starts later", () => {
    expect(toSession("4F", { third: 2026, fourth: 2028 })).toBe("20289");
    expect(toSession("4S", { third: 2026, fourth: 2028 })).toBe("20291");
  });

  it("labels a session", () => {
    expect(sessionLabel("20269")).toBe("Fall 2026");
    expect(sessionLabel("20271")).toBe("Winter 2027");
  });

  it("defaults to the next September, with PEY before fourth year", () => {
    expect(defaultYears(new Date(2027, 1, 10))).toEqual({ third: 2027, fourth: 2029 });
    expect(defaultYears(new Date(2026, 11, 24))).toEqual({ third: 2027, fourth: 2029 });
  });
});

describe("magellanChanges", () => {
  it("finds the moved and the removed courses, listing a capstone once", () => {
    const entered = {
      ECE302: "20269", ECE311: "20269", ECE568: "20281", ECE496: "20279", ECE497: "20281",
    };
    expect(magellanChanges([["ECE302", "20269"], ["ECE311", "20271"], ["ECE421", "20279"]], entered)).toEqual({
      moved: { ECE311: "20269" },
      removed: [["ECE568", "20281"], ["ECE496", "20279"]],
    });
  });
});

describe("Magellan's tables", () => {
  it("keep each block in alphabetical order, and every course has a name", () => {
    for (const { kernels, others } of magellanAreas) {
      for (const list of [kernels.F, kernels.S, others.F, others.S]) {
        expect(list).toEqual([...list].sort());
        for (const code of list) {
          expect(mockCourses[code]?.name ?? magellanOnlyNames[code]).toBeTruthy();
        }
      }
    }
  });
});

describe("plannedInArea", () => {
  const area = (n: number) => magellanAreas[n - 1];

  it("lists each planned course once, kernels first, in the column of its term", () => {
    const sessions = { ECE302: "20269", ECE361: "20279", ECE466: "20281", ECE345: "20269" };
    expect(plannedInArea(area(5), sessions)).toEqual([
      { code: "ECE361", column: "F", session: "20279", kernel: true },
      { code: "ECE302", column: "F", session: "20269", kernel: false },
      { code: "ECE466", column: "S", session: "20281", kernel: false },
    ]);
    expect(plannedInArea(area(1), sessions)).toEqual([]);
  });

  it("points to the column Magellan has when the planned term is not there", () => {
    // Magellan lists ECE461 in fall only
    expect(plannedInArea(area(5), { ECE461: "20271" })[0].column).toBe("F");
  });
});

describe("buildMagellanForm", () => {
  it("sorts a full plan into the parts of the form", () => {
    const form = build({
      "3F.1": "ECE302", "3S.1": "CIV300", "3S.2": "JRE410",
      "4F.1": "ECE496", "4F.2": "CSC413", "4F.3": "ENT200",
      "4S.1": "ECE497", "4S.2": "ECE472", "4S.3": "ENV100", "4S.4": "MIE369",
    });
    expect(form.sessions).toEqual({ ECE302: "20269", CIV300: "20271" });
    expect(form.economics).toBe("20281");
    expect(form.capstone).toEqual({ code: "ECE496", session: "20279" });
    expect(form.otherDepartment.map((c) => c.code)).toEqual(["MIE369"]);
    expect(form.freeElective.map((c) => c.code)).toEqual(["CSC413"]);
    expect(form.hssCs.map((c) => [c.code, c.session])).toEqual([
      ["JRE410", "20271"], ["ENT200", "20279"], ["ENV100", "20281"],
    ]);
  });

  it("leaves out courses taken before third year", () => {
    const form = build({ "XX.1": "HPS120", "XX.2": "ECE302" });
    expect(form.hssCs).toEqual([]);
    expect(form.sessions).toEqual({});
  });

  it("puts what does not fit elsewhere under free electives", () => {
    const form = build({
      "3F.1": "JRE300", "3F.2": "JRE410", "3S.1": "JRE420", "3S.2": "TEP343",
      "4F.1": "ENT200", "4F.2": "MIE369", "4F.3": "AER372",
    }, { AER372: { name: "Control Systems" } });
    expect(form.hssCs).toHaveLength(4);
    expect(form.otherDepartment.map((c) => c.code)).toEqual(["MIE369"]);
    expect(form.freeElective.map((c) => c.code)).toEqual(["ENT200", "AER372"]);
  });

  it("gives the boxes to degree courses before extra ones", () => {
    const form = build(
      { "3F.1": "CSC413", "3S.1": "STA414" },
      {
        CSC413: { ...mockCourses.CSC413, isExtra: true },
        STA414: { name: "Statistical Methods" },
      }
    );
    expect(form.freeElective.map((c) => c.code)).toEqual(["STA414", "CSC413"]);
  });

  it("marks placeholders", () => {
    expect(build({ "3F.1": "HSS000" }).hssCs[0].placeholder).toBe(true);
  });
});
