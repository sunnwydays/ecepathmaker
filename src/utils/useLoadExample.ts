import { useCurriculum, useLayoutContext } from "../components/layout/Layout";
import { examplePlans, fiveYearExample } from "../data/examplePlans";
import { hasFifthYear } from "./emptyGrid";
import { applyPlan } from "./planner/applyPlan";

/** Gives a function that puts the curriculum's example plan on the grid */
export const useLoadExample = () => {
  const curriculum = useCurriculum();
  const {
    courses,
    coursesOnGrid,
    setCoursesOnGrid,
    setCoursesUsed,
    setDependencies,
  } = useLayoutContext();

  return () => {
    const example = examplePlans[curriculum.id];
    const plan = hasFifthYear(coursesOnGrid) ? fiveYearExample(example) : example;
    const applied = applyPlan({ plan, courses, coursesOnGrid });
    setCoursesOnGrid(applied.coursesOnGrid);
    setCoursesUsed(applied.coursesUsed);
    setDependencies(applied.dependencies);
  };
};
