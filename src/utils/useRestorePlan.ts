import { useLayoutContext } from "../components/layout/Layout";

/**
 * Gives a function that puts the plan back to how it is right now. Take it
 * before a change that replaces the plan, and offer it as Undo.
 */
export const useRestorePlan = () => {
  const {
    courses,
    setCourses,
    coursesUsed,
    setCoursesUsed,
    coursesOnGrid,
    setCoursesOnGrid,
    dependencies,
    setDependencies,
  } = useLayoutContext();

  return () => {
    setCourses(courses);
    setCoursesUsed(coursesUsed);
    setCoursesOnGrid(coursesOnGrid);
    setDependencies(dependencies);
  };
};
