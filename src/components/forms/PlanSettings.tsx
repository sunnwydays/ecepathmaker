import { FC, useState } from "react";
import { textLink } from "../../styles/ui";
import { sessionLabel } from "../../utils/magellan";
import { useStudyYears } from "../../utils/useStudyYears";
import { useCurriculum } from "../layout/Layout";
import CurriculumPicker from "./CurriculumPicker";
import { SixthToggle, YearFiveToggle } from "./GridToggles";
import StudyYearPickers from "./StudyYearPickers";

/** Curriculum and study years in one line, with the controls behind "Edit" */
const PlanSettings: FC<{ toggles?: boolean }> = ({ toggles = true }) => {
  const curriculum = useCurriculum();
  const { years, setYears, extended } = useStudyYears();
  const [editing, setEditing] = useState(false);

  const parts = [
    curriculum.label,
    `3rd year starts ${sessionLabel(`${years.third}9`)}`,
    `4th year starts ${sessionLabel(`${years.fourth}9`)}`,
    ...(extended && years.fifth ? [`5th year starts ${sessionLabel(`${years.fifth}9`)}`] : []),
  ];

  return (
    // As wide as what is under it: wraps instead of widening the column
    <div className="mb-4 w-0 min-w-full">
      <p className="text-sm dark:text-gray-50" data-testid="plan-settings">
        {parts.join(" · ")} ·{" "}
        <button
          type="button"
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
          className={textLink}
        >
          {editing ? "Done" : "Edit"}
        </button>
      </p>
      {/* Hidden, not unmounted: the Year 5 logic lives in these controls */}
      <div className={editing ? "mt-3" : "hidden"}>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <CurriculumPicker />
          {toggles && (
            <div className="flex items-center gap-5">
              <YearFiveToggle />
              <SixthToggle />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-6">
          <StudyYearPickers years={years} extended={extended} onChange={setYears} />
        </div>
      </div>
    </div>
  );
};

export default PlanSettings;
