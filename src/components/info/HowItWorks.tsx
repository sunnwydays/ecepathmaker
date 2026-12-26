import { FC } from "react";
import { Link } from "react-router-dom";
import { buttonPrimary, buttonSecondary, fillGreen, textLink } from "../../styles/ui";
import { useLoadExample } from "../../utils/useLoadExample";
import { useCurriculum, useLayoutContext } from "../layout/Layout";
import GuidePanel from "./GuidePanel";

interface HowItWorksProps {
  // The grid holds the example plan, loaded a moment ago
  example?: boolean;
  onClose: () => void;
}

/** Three steps: plan, check, enter in Magellan */
const HowItWorks: FC<HowItWorksProps> = ({ example, onClose }) => {
  const curriculum = useCurriculum();
  const { coursesOnGrid } = useLayoutContext();
  const loadExample = useLoadExample();
  const gridEmpty = Object.values(coursesOnGrid).every((code) => !code);

  const steps = [
    {
      title: "Plan",
      text: "Click an empty slot to see what fits there, or drag courses in from the list.",
    },
    {
      title: "Check",
      text: "The chips above the course list show what you still need. Click one to find courses for it.",
    },
    {
      title: "Enter in Magellan",
      text:
        curriculum.id === "ece-pre2026"
          ? "Open it beside the real Magellan and tick courses off as you go. If the plan changes later, it shows what to update."
          : "The side-by-side view does not cover your curriculum yet. Your plan stays saved here until it does.",
    },
  ];

  return (
    <GuidePanel
      label="How it works"
      testId="how-it-works"
      closeLabel="Hide how it works"
      onClose={onClose}
    >
      <ol className="grid grid-cols-3 gap-6 pr-8">
        {steps.map(({ title, text }, i) => (
          <li key={title} className="flex gap-3">
            <span
              aria-hidden
              className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${fillGreen}`}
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
        <button type="button" onClick={onClose} className={buttonPrimary}>
          Got it
        </button>
        {example ? (
          <span>
            This plan is only an example: swap in courses you like, or press Clear to start over.
          </span>
        ) : (
          gridEmpty && (
            <>
              <button
                type="button"
                onClick={loadExample}
                className={buttonSecondary}
                data-testid="load-example"
              >
                Show me an example plan
              </button>
              <Link to="/plan" className={textLink}>
                Draft one with AI
              </Link>
            </>
          )
        )}
      </div>
    </GuidePanel>
  );
};

export default HowItWorks;
