import { Dispatch, FC, SetStateAction, useMemo, useState } from "react";
import { Plus, SlidersHorizontal } from "lucide-react";
import { EvaluationResult } from "../../requirements/types";
import { FilterState, GridPositionBase } from "../../types/types";
import { buttonSecondary, textLink } from "../../styles/ui";
import { defaultFilters } from "../../utils/defaultFilters";
import { filterCourses } from "../../utils/filterCourses";
import { getYearTerm } from "../../utils/getYearTerm";
import { explainTerm, termName, whyNotYet } from "../../utils/gridProblems";
import { sortCourses } from "../../utils/sortCourses";
import { groupWord } from "../../utils/planner/buildPrompt";
import { validateCourseCode } from "../../utils/validateCourse";
import Filter from "../forms/Filter";
import TextInput from "../forms/TextInput";
import NoCourses from "../info/NoCourses";
import { useNotify } from "../info/Notices";
import { useCurriculum, useLayoutContext } from "../layout/Layout";
import MakerCard from "./MakerCard";
import RequirementChips from "./RequirementChips";

interface CourseBucketProps {
  filters: FilterState;
  setFilters: Dispatch<SetStateAction<FilterState>>;
  // The requirement the filters are following
  requirement: string | null;
  pickRequirement: (id: string | null) => void;
  result: EvaluationResult;
  // How many courses on the grid are in a term they do not fit
  problems: number;
  // The empty slot that was clicked: only what fits there is shown
  target: GridPositionBase | null;
  onClearTarget: () => void;
  // The course the user just moved
  landed: string | null;
  // Returns whether the course was added
  onAdd: (code: string) => boolean;
  // Opens a course in the form. A code that is not in the list is a new course.
  onEdit: (code: string) => void;
}

const toolButton = `flex items-center gap-1.5 dark:text-gray-50 ${buttonSecondary}`;
const cards = "flex flex-wrap content-start justify-center gap-2";

/** The courses to choose from: what can be taken first, then what has to wait and why */
const CourseBucket: FC<CourseBucketProps> = ({
  filters,
  setFilters,
  requirement,
  pickRequirement,
  result,
  problems,
  target,
  onClearTarget,
  landed,
  onAdd,
  onEdit,
}) => {
  const curriculum = useCurriculum();
  const { courses, coursesUsed, coursesOnGrid } = useLayoutContext();
  const notify = useNotify();
  const [showFilters, setShowFilters] = useState(false);
  const term = target && getYearTerm(target);

  // Why each course cannot be taken in this term, or in any term yet
  const reasons = useMemo(() => {
    const plan = { courses, coursesUsed, coursesOnGrid };
    return Object.fromEntries(
      Object.keys(courses).map((code) => [
        code,
        term ? explainTerm(code, term, plan) : whyNotYet(code, plan),
      ])
    );
  }, [courses, coursesUsed, coursesOnGrid, term]);

  const sorted = useMemo(() => sortCourses(curriculum, courses), [curriculum, courses]);
  const matching = sorted.filter((code) =>
    filterCourses(filters, code, courses[code], curriculum)
  );
  const unused = matching.filter((code) => !coursesUsed[code]);
  const ready = unused.filter((code) => !reasons[code]);
  // For one slot the others only matter when nothing fits, to say why
  const waiting = term && ready.length ? [] : unused.filter((code) => reasons[code]);

  const word = groupWord(curriculum).toLowerCase();
  const { streams, availableF, availableS } = filters;
  const chosen = [
    ...(streams.length
      ? [`${word}${streams.length > 1 ? "s" : ""} ${[...streams].sort().join(", ")}`]
      : []),
    ...(availableF && availableS
      ? []
      : [availableF ? "fall courses" : availableS ? "winter courses" : "courses in either term"]),
    ...(filters.isKernel ? ["kernels"] : []),
    ...(filters.isCS ? ["CS"] : []),
    ...(filters.isHSS ? ["HSS"] : []),
    ...(filters.isSciMath ? ["Sci/Math"] : []),
    ...(filters.isArtSci ? ["ArtSci"] : []),
    ...(filters.isEng ? ["Engi"] : []),
  ];
  const requirementLabel = result.results.find((r) => r.id === requirement)?.label;
  const showing = [
    ...(term ? [`what fits ${term}`] : []),
    ...(requirementLabel ? [`courses for ${requirementLabel}`] : chosen),
  ].join(" + ");

  // Enter in the search adds the course when it is the only one listed
  const addOnlyListed = () => {
    const listed = [...ready, ...waiting];
    if (listed.length === 1) {
      if (onAdd(listed[0])) setFilters((prev) => ({ ...prev, searchTerm: "" }));
    } else if (listed.length) {
      notify({
        success: true,
        message: "Narrow it down to one course, then press Enter to add it",
      });
    } else {
      notify({ message: `No unused courses match "${filters.searchTerm}"` });
    }
  };

  const card = (code: string) => (
    <MakerCard
      key={code}
      id={code}
      code={code}
      landed={landed === code}
      // The card already says which course it is
      locked={reasons[code]?.replace(`${code} `, "")}
      addTo={target ?? undefined}
      onAdd={() => onAdd(code)}
      onEdit={() => onEdit(code)}
      {...courses[code]}
    />
  );

  return (
    <div className="min-w-0 flex-1 scroll-mt-20" id="course-bucket">
      <div className="mb-3 text-center dark:text-gray-50" aria-live="polite">
        <h2 className="mb-1 text-xl font-medium">
          {term ? (
            `👇 These fit ${termName(term)}`
          ) : (
            <>
              <span className="hidden lg:inline">👈 Drag courses into the grid</span>
              <span className="lg:hidden">☝️ Hold and drag courses into the grid</span>
            </>
          )}
        </h2>
        <p>
          {term
            ? "🔍 Click a course for details and to add it"
            : "🔍 Click a course for details, or an empty slot to see what fits"}
        </p>
      </div>
      <RequirementChips
        result={result}
        curriculum={curriculum}
        problems={problems}
        picked={requirement}
        onPick={(id) => pickRequirement(id === requirement ? null : id)}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <form
          className="min-w-44 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            addOnlyListed();
          }}
        >
          <TextInput
            name="searchTerm"
            value={filters.searchTerm}
            placeholder="Search by code or name"
            onChange={(e) => setFilters((prev) => ({ ...prev, searchTerm: e.target.value }))}
            testId="filter-search"
            searchIcon
          />
        </form>
        <button
          type="button"
          aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}
          className={toolButton}
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          Filters
        </button>
        <button type="button" onClick={() => onEdit("")} className={toolButton}>
          <Plus aria-hidden className="size-4" />
          Custom course
        </button>
      </div>
      <div className={showFilters ? "mt-2" : "hidden"}>
        <Filter filters={filters} setFilters={setFilters} hideSearch />
      </div>
      <p className="mt-2 text-center text-xs text-gray-500 dark:text-gray-300">
        {showing ? (
          <>
            Showing {showing}{" "}
            <button
              type="button"
              onClick={() => {
                onClearTarget();
                pickRequirement(null);
              }}
              className={`ml-1 ${textLink}`}
            >
              Show all
            </button>
          </>
        ) : (
          `🍂 fall only · ❄️ winter only · (k) kernel · colour = ${word}`
        )}
      </p>
      <div
        className="mt-2 max-h-[22rem] w-wps overflow-y-auto pt-1 lg:max-h-[33rem] lg:w-full"
        data-testid="bucket"
      >
        {ready.length > 0 && <div className={cards}>{ready.map(card)}</div>}
        {waiting.length > 0 && (
          <>
            <h3 className="mb-2 mt-4 text-center text-sm font-medium text-gray-600 first:mt-0 dark:text-gray-300">
              {term
                ? `🔒 None of these fit ${termName(term)}`
                : "🔒 Not yet: these need another course first"}
            </h3>
            <div className={cards}>{waiting.map(card)}</div>
          </>
        )}
        {!unused.length && matching.length > 0 && (
          <ul className="list-inside list-disc select-none italic text-gray-500 dark:text-gray-300">
            Courses on grid that match the filter:{" "}
            {matching.map((code) => (
              <li className="not-italic" key={code}>
                {coursesUsed[code]}: {code} - {courses[code].name}
              </li>
            ))}
          </ul>
        )}
        {!matching.length && (
          <NoCourses
            onReset={() => setFilters({ ...defaultFilters })}
            onAdd={() => {
              const typed = filters.searchTerm.trim().toUpperCase();
              onEdit(validateCourseCode(typed) ? typed : "");
            }}
          />
        )}
      </div>
    </div>
  );
};

export default CourseBucket;
