import { FC, useState } from "react";
import { Link } from "react-router-dom";
import { panelEdge } from "../../styles/ui";
import { hasFifthYear } from "../../utils/emptyGrid";
import { sessionLabel } from "../../utils/magellan";
import { Stage, studyPlanFor } from "../../utils/studyStage";
import { useLoadExample } from "../../utils/useLoadExample";
import { useStudyYears } from "../../utils/useStudyYears";
import ViewToggle from "../forms/ViewToggle";
import { useLayoutContext } from "../layout/Layout";
import GuidePanel from "./GuidePanel";

const STAGES = [
  { id: "1", label: "1st" },
  { id: "2", label: "2nd" },
  { id: "3", label: "3rd" },
  { id: "pey", label: "On PEY" },
  { id: "4", label: "4th" },
] as const;

const PEY_ANSWERS = [
  { id: "yes", label: "Yes, or not sure" },
  { id: "no", label: "No" },
] as const;

const PROGRAMS = [
  { id: "ele", label: "Electrical" },
  { id: "cpe", label: "Computer" },
] as const;

interface Answers {
  stage: Stage | null;
  pey: "yes" | "no";
  // Electrical until they say otherwise, and shown as picked
  program: "ele" | "cpe";
}

const choice = `block p-3 text-left ${panelEdge}`;
const otherChoice = "bg-white hover:bg-neutral1 dark:bg-gray-700 dark:hover:bg-gray-600";
const bestChoice =
  "!border-green3 bg-green1/60 hover:bg-green1 dark:!border-green2 dark:bg-green4 dark:hover:brightness-110";

const Choice: FC<{ title: string; text: string }> = ({ title, text }) => (
  <>
    <span className="block font-semibold">{title}</span>
    <span className="block text-sm text-gray-600 dark:text-gray-300">{text}</span>
  </>
);

interface SetupCardProps {
  onPaste: () => void;
  onDone: (loadedExample: boolean) => void;
  onClose: () => void;
}

/** First visit: which year someone is in, then how they want to start */
const SetupCard: FC<SetupCardProps> = ({ onPaste, onDone, onClose }) => {
  const { coursesOnGrid, setMagellanYears, setCurriculumId } = useLayoutContext();
  const { years } = useStudyYears();
  const loadExample = useLoadExample();
  const [answers, setAnswers] = useState<Answers>({ stage: null, pey: "yes", program: "ele" });
  const { stage, pey, program } = answers;

  // Each answer counts at once, so there is nothing to confirm
  const answer = (change: Partial<Answers>) => {
    const next = { ...answers, ...change };
    setAnswers(next);
    if (!next.stage) return;
    const { admitted, years } = studyPlanFor(next.stage, next.pey === "yes");
    const { third } = years;
    setMagellanYears((prev) => ({
      ...prev,
      usual: years,
      ...(hasFifthYear(coursesOnGrid) && {
        extended: { third, fourth: third + 1, fifth: third + 2 },
      }),
    }));
    setCurriculumId(admitted >= 2026 ? `${next.program}-2026` : "ece-pre2026");
  };

  const admitted = stage && studyPlanFor(stage, pey === "yes").admitted;
  const best = stage && (stage === "1" || stage === "2" ? "example" : "paste");
  const look = (id: "paste" | "example") => `${choice} ${best === id ? bestChoice : otherChoice}`;

  return (
    <GuidePanel label="Setup" testId="setup" closeLabel="Skip setup" onClose={onClose}>
      <h2 className="mb-3 text-lg font-semibold">👋 First time here? Two quick questions</h2>

      <p className="mb-1 font-medium">What year are you in?</p>
      <ViewToggle
        label="What year are you in?"
        options={STAGES}
        value={stage}
        onChange={(stage) => answer({ stage })}
        className="mb-3"
      />
      {stage && stage !== "pey" && (
        <>
          <p className="mb-1 font-medium">PEY after 3rd year?</p>
          <ViewToggle
            label="PEY after 3rd year?"
            options={PEY_ANSWERS}
            value={pey}
            onChange={(pey) => answer({ pey })}
            className="mb-3"
          />
        </>
      )}
      {admitted !== null && admitted >= 2026 && (
        <>
          <p className="mb-1 font-medium">Which program?</p>
          <ViewToggle
            label="Which program?"
            options={PROGRAMS}
            value={program}
            onChange={(program) => answer({ program })}
            className="mb-3"
          />
        </>
      )}
      {stage && (
        <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
          3rd year starts {sessionLabel(`${years.third}9`)}, 4th year{" "}
          {sessionLabel(`${years.fourth}9`)}. You can change this above the grid any time.
        </p>
      )}

      <p className="mb-2 mt-4 font-medium">How do you want to start?</p>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <button type="button" onClick={onPaste} className={look("paste")}>
          <Choice title="📋 Paste from Magellan" text="If you already picked upper-year courses there" />
        </button>
        <button
          type="button"
          onClick={() => {
            loadExample();
            onDone(true);
          }}
          data-testid="load-example"
          className={look("example")}
        >
          <Choice title="✨ See an example plan" text="A full plan to change as you like" />
        </button>
        <Link to="/plan" className={`${choice} ${otherChoice}`}>
          <Choice title="🤖 Draft one with AI" text="Answer a few questions, get a prompt" />
        </Link>
        <button type="button" onClick={() => onDone(false)} className={`${choice} ${otherChoice}`}>
          <Choice title="✏️ Start from scratch" text="Pick courses yourself" />
        </button>
      </div>
      <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
        No account needed: your plan saves itself in this browser.
      </p>
    </GuidePanel>
  );
};

export default SetupCard;
