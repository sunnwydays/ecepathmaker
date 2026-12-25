import { FC } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { buttonPrimary, iconButton, panelEdge, textLink } from "../../styles/ui";
import { hasFifthYear } from "../../utils/emptyGrid";
import { examplePlans, fiveYearExample } from "../../data/examplePlans";
import { applyPlan } from "../../utils/planner/applyPlan";
import { useCurriculum, useLayoutContext } from "../layout/Layout";

const STEPS = [
  {
    title: "Plan",
    text: "Drag courses into your terms, or click a course and press Add.",
  },
  {
    title: "Check",
    text: "Requirements update as you go. Press Find next to a ❌ to see what fixes it.",
  },
  {
    title: "Copy to Magellan",
    text: "Open the Magellan view beside the real site and tick off courses as you enter them.",
  },
];

/** Three-step intro for someone who has not planned anything yet */
const GettingStarted: FC<{ onDismiss: () => void }> = ({ onDismiss }) => {
  const curriculum = useCurriculum();
  const {
    courses,
    coursesOnGrid,
    setCoursesOnGrid,
    setCoursesUsed,
    setDependencies,
  } = useLayoutContext();
  const gridEmpty = Object.values(coursesOnGrid).every((code) => !code);
  const example = examplePlans[curriculum.id];

  const loadExample = () => {
    const plan = hasFifthYear(coursesOnGrid) ? fiveYearExample(example) : example;
    const applied = applyPlan({ plan, courses, coursesOnGrid });
    setCoursesOnGrid(applied.coursesOnGrid);
    setCoursesUsed(applied.coursesUsed);
    setDependencies(applied.dependencies);
  };

  return (
    <section
      aria-label="How it works"
      data-testid="getting-started"
      className={`relative mb-6 bg-green1 bg-opacity-25 p-4 pr-12 dark:bg-green4 dark:bg-opacity-40 dark:text-gray-50 ${panelEdge}`}
    >
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Hide how it works"
        className={`absolute right-2 top-2 ${iconButton}`}
      >
        <X className="size-4" />
      </button>
      <ol className="grid grid-cols-3 gap-6">
        {STEPS.map(({ title, text }, i) => (
          <li key={title} className="flex gap-3">
            <span
              aria-hidden
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-green3 text-sm font-semibold text-white"
            >
              {i + 1}
            </span>
            <div>
              <h2 className="font-semibold">{title}</h2>
              <p className="text-sm text-gray-600 dark:text-gray-300">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {gridEmpty && example && (
          <button
            type="button"
            onClick={loadExample}
            className={buttonPrimary}
            data-testid="load-example"
          >
            Show me an example plan
          </button>
        )}
        <Link to="/plan" className={textLink}>
          Draft one with AI
        </Link>
        <span className="text-gray-600 dark:text-gray-300">
          No account needed: your plan saves itself in this browser.
        </span>
      </div>
    </section>
  );
};

export default GettingStarted;
