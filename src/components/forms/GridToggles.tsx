import { FC, useEffect, useState } from "react";
import { useLayoutContext } from "../layout/Layout";
import { fifthYearFilled, hasFifthYear, sixthFilled, withFifthYear } from "../../utils/emptyGrid";
import Announcement from "../info/Announcement";

interface GridToggleProps {
  label: string;
  hint: string;
  message: string;
  testId: string;
  on: boolean;
  filled: boolean;
  toggle: () => void;
}

const GridToggle: FC<GridToggleProps> = ({ label, hint, message, testId, on, filled, toggle }) => {
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    if (!refused) return;
    const timeout = setTimeout(() => setRefused(false), 2000);
    return () => clearTimeout(timeout);
  }, [refused]);

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-disabled={filled}
        onClick={() => filled ? setRefused(true) : toggle()}
        data-testid={testId}
        className={`mb-4 flex items-center gap-2 font-medium dark:text-gray-50 ${
          filled ? "opacity-50 cursor-not-allowed saturate-50" : ""
        }`}
      >
        <span title={hint}>{label}</span>
        <span
          className={`relative inline-block h-6 w-11 rounded-full transition-colors ${
            on ? "bg-green2" : "bg-neutral3 dark:bg-gray-500"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${
              on ? "translate-x-5" : ""
            }`}
          />
        </span>
      </button>
      {refused && filled && <Announcement>{message}</Announcement>}
    </>
  );
};

export const SixthToggle: FC = () => {
  const { showSixth, setShowSixth, coursesOnGrid } = useLayoutContext();
  const filled = sixthFilled(coursesOnGrid);
  return (
    <GridToggle
      label="6th column"
      message="Move the courses out of the 6th column first"
      hint="For a term with 6 courses (overloading)"
      testId="toggle-sixth"
      on={showSixth || filled}
      filled={filled}
      toggle={() => setShowSixth(!showSixth)}
    />
  );
};

export const YearFiveToggle: FC = () => {
  const { coursesOnGrid, setCoursesOnGrid } = useLayoutContext();
  const on = hasFifthYear(coursesOnGrid);
  return (
    <GridToggle
      label="Year 5"
      message="Move the courses out of Year 5 first"
      hint="Add fall and winter for a lighter course load or courses during PEY"
      testId="toggle-year-five"
      on={on}
      filled={fifthYearFilled(coursesOnGrid)}
      toggle={() => setCoursesOnGrid((grid) => withFifthYear(grid, !on))}
    />
  );
};
