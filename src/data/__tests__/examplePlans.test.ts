import mockCourses from "../mockCourses";
import { examplePlans, fiveYearExample } from "../examplePlans";
import { curricula } from "../../requirements/curricula";
import { evaluate } from "../../requirements/evaluate";
import { emptyGrid } from "../../utils/emptyGrid";
import { applyPlan } from "../../utils/planner/applyPlan";
import { findGridProblems } from "../../utils/gridProblems";

describe("example plans", () => {
  it.each(curricula.flatMap((c) => [
    [c.id, c, examplePlans[c.id]] as const,
    [`${c.id} with Year 5`, c, fiveYearExample(examplePlans[c.id])] as const,
  ]))(
    "%s has one that graduates with every course in a valid term",
    (_id, curriculum, example) => {
      const applied = applyPlan({
        plan: example,
        courses: mockCourses,
        coursesOnGrid: emptyGrid,
      });
      const plan = { courses: mockCourses, ...applied };
      const result = evaluate(curriculum, plan);

      expect(applied.warnings).toEqual([]);
      expect(applied.placed).toBe(20);
      expect(findGridProblems(plan)).toEqual([]);
      expect(result.results.filter((r) => !r.met)).toEqual([]);
    }
  );
});
