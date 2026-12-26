import { FC } from "react";
import { filtersFor } from "../../requirements/findFilters";
import { Curriculum, EvaluationResult } from "../../requirements/types";

interface RequirementChipsProps {
  result: EvaluationResult;
  curriculum: Curriculum;
  // How many courses on the grid are in a term they do not fit
  problems: number;
  // The requirement the course list is following
  picked: string | null;
  onPick: (id: string) => void;
}

const chip = "whitespace-nowrap rounded-full border px-2.5 py-1 transition-colors";
const idle = "border-neutral3 dark:border-gray-500";
const clickable = "hover:bg-neutral1 dark:hover:bg-gray-600";

const showDetails = () =>
  document
    .getElementById("requirements")
    ?.scrollIntoView?.({ behavior: "smooth", block: "start" });

/** What the plan still needs, next to the courses. A click finds courses for it. */
const RequirementChips: FC<RequirementChipsProps> = ({
  result,
  curriculum,
  problems,
  picked,
  onPick,
}) => {
  const met = result.results.filter((r) => r.met).length;

  return (
    <div
      role="group"
      aria-label="Requirements"
      className="flex flex-wrap justify-center gap-1.5 text-xs dark:text-gray-50"
    >
      <button
        type="button"
        onClick={showDetails}
        className={`${chip} ${clickable} font-semibold ${
          problems ? "border-comp4 text-comp4 dark:border-comp1 dark:text-comp1" : idle
        }`}
        data-testid="requirement-progress"
      >
        {problems
          ? `⚠️ ${problems} to fix`
          : result.graduates
            ? "🎓 Requirements met"
            : `${met} of ${result.results.length} met`}{" "}
        ↓
      </button>
      {result.results.map((r) => {
        const text = `${r.met ? "✅ " : ""}${r.label}${
          r.showProgress && !r.met ? ` ${r.have}/${r.need}` : ""
        }`;
        const helps = filtersFor(r.id, curriculum, result);
        // Any course counts toward the total, so there is nothing to narrow down
        return helps && Object.keys(helps).length ? (
          <button
            key={r.id}
            type="button"
            title={r.tooltip}
            aria-pressed={picked === r.id}
            onClick={() => onPick(r.id)}
            className={`${chip} ${
              picked === r.id
                ? "border-green4 bg-green4 text-white dark:border-green2 dark:bg-green2 dark:text-gray-900"
                : `${idle} ${clickable}`
            }`}
          >
            {text}
          </button>
        ) : (
          <span key={r.id} title={r.tooltip} className={`${chip} border-transparent`}>
            {text}
          </span>
        );
      })}
    </div>
  );
};

export default RequirementChips;
