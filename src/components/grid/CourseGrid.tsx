import { FC, RefObject, useEffect, useMemo, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  MouseSensor,
  TouchSensor,
  UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { createPortal } from "react-dom";
import {
  CoursesUsed,
  GridPosition,
  GridPositionBase,
  ValidYearTerms,
  YearTerm,
} from "../../types/types";
import { evaluate } from "../../requirements/evaluate";
import { addDependencies } from "../../utils/addDependencies";
import { sixthFilled, studyTerms } from "../../utils/emptyGrid";
import { clearExtra, toggleExtra } from "../../utils/extraCourses";
import { getValidYearTerms } from "../../utils/getValidYearTerms";
import { getYearTerm } from "../../utils/getYearTerm";
import { explainTerm, findGridProblems, termName } from "../../utils/gridProblems";
import { toSession } from "../../utils/magellan";
import { useCourseFilters } from "../../utils/useCourseFilters";
import { useQuickAdd } from "../../utils/useQuickAdd";
import { useStudyYears } from "../../utils/useStudyYears";
import PlanSettings from "../forms/PlanSettings";
import { useNotify } from "../info/Notices";
import WillYouGraduate from "../info/WillYouGraduate";
import { useCurriculum, useLayoutContext } from "../layout/Layout";
import CourseBucket from "./CourseBucket";
import DraggedCard from "./DraggedCard";
import Droppable from "./Droppable";
import MakerCard from "./MakerCard";

const XX_LABEL = "XX · Before 3rd yr";
const FIVE_COLUMNS = [1, 2, 3, 4, 5];
const SIX_COLUMNS = [1, 2, 3, 4, 5, 6];

/** Scrolls to the course list, unless its top is already in sight */
const showCourses = () => {
  const list = document.getElementById("course-bucket");
  const top = list?.getBoundingClientRect().top ?? 0;
  if (top < 0 || top > window.innerHeight / 2) {
    list?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
};

interface CourseGridProps {
  // The grid itself, for the screenshot
  gridRef: RefObject<HTMLDivElement>;
  // Opens a course in the form
  onEdit: (code: string) => void;
}

const CourseGrid: FC<CourseGridProps> = ({ gridRef, onEdit }) => {
  const {
    courses,
    setCourses,
    coursesUsed,
    setCoursesUsed,
    coursesOnGrid,
    setCoursesOnGrid,
    dependencies,
    setDependencies,
    showSixth,
  } = useLayoutContext();
  const curriculum = useCurriculum();
  const notify = useNotify();
  const { years } = useStudyYears();

  const rows: YearTerm[] = ["XX", ...studyTerms(coursesOnGrid)];
  const sixthVisible = showSixth || sixthFilled(coursesOnGrid);
  const columns = sixthVisible ? SIX_COLUMNS : FIVE_COLUMNS;

  const plan = useMemo(
    () => ({ courses, coursesUsed, coursesOnGrid }),
    [courses, coursesUsed, coursesOnGrid]
  );
  const result = useMemo(() => evaluate(curriculum, plan), [curriculum, plan]);
  const problems = useMemo(() => findGridProblems(plan), [plan]);
  const problemOf = Object.fromEntries(problems.map((p) => [p.code, p.message]));

  const courseFilters = useCourseFilters(curriculum, result);

  // An empty slot that was clicked. The course list shows what fits there.
  const [picked, setPicked] = useState<GridPositionBase | null>(null);
  // It stops counting once it is filled, or gone with Year 5
  const target = picked && coursesOnGrid[picked] === "" ? picked : null;

  // The card the user just moved: it fades in at its new spot (and only then)
  const [landed, setLanded] = useState<string | null>(null);
  useEffect(() => {
    if (landed === null) return;
    const timer = setTimeout(() => setLanded(null), 300);
    return () => clearTimeout(timer);
  }, [landed]);

  const quickAdd = useQuickAdd(target);
  const addCourse = (code: string): boolean => {
    if (!quickAdd(code)) return false;
    setLanded(code);
    // On to the next empty slot of the term, so that it can be filled in one go
    const term = target && getYearTerm(target);
    const next = columns
      .map((column) => `${term}.${column}` as GridPositionBase)
      .find((slot) => slot !== target && coursesOnGrid[slot] === "");
    setPicked(next ?? null);
    return true;
  };

  // Does not check prerequisites
  const removeCourseFromSlot = (code: UniqueIdentifier, slot: GridPosition) => {
    setCoursesOnGrid((prev) => (slot ? { ...prev, [slot]: "" } : prev));
    setCoursesUsed((prev) => ({ ...prev, [code]: "" as const }));
    setCourses((prev) => clearExtra(prev, [String(code)]));
  };

  // Takes a course off the grid, unless another course there needs it.
  // Returns whether it was removed.
  const removeSafely = (code: UniqueIdentifier, slot: GridPosition): boolean => {
    const already = new Set(problems.map((p) => p.code));
    const needing = findGridProblems({
      courses,
      coursesUsed: { ...coursesUsed, [code]: "" } as CoursesUsed,
      coursesOnGrid: slot ? { ...coursesOnGrid, [slot]: "" } : coursesOnGrid,
    })
      .map((p) => p.code)
      .filter((other) => other !== code && !already.has(other));

    if (needing.length) {
      const one = needing.length === 1;
      notify({
        message: `${needing.join(", ")} need${one ? "s" : ""} ${code}, so remove ${one ? "it" : "them"} first`,
      });
      return false;
    }
    removeCourseFromSlot(code, slot);
    return true;
  };

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 2 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } })
  );
  const [dragged, setDragged] = useState<{ code: string; terms: ValidYearTerms } | null>(null);

  const handleDragStart = ({ active }: DragStartEvent) => {
    const code = String(active.id);
    setDragged({
      code,
      terms: getValidYearTerms({ coursesOnGrid, coursesUsed, course: courses[code] }),
    });
  };

  const handleDragEnd = ({ over, active }: DragEndEvent) => {
    setDragged(null);
    const code = String(active.id);
    const source = coursesUsed[code];

    if (!over) {
      // a card dropped from the list onto nothing has not moved
      if (removeSafely(code, source) && source) setLanded(code);
      return;
    }

    const slot = over.id as GridPosition;
    if (source === slot) return;
    const refusal = explainTerm(code, getYearTerm(slot), plan);
    if (refusal) {
      notify({ message: refusal });
      return;
    }

    addDependencies({ code, courses, dependencies, setDependencies });

    // Remove the course at the destination, unless others need it
    const there = coursesOnGrid[slot as GridPositionBase];
    if (there && !removeSafely(there, slot)) return;

    // Functional updates, on top of the removal above
    setCoursesOnGrid((prev) => ({
      ...prev,
      ...(source && { [source]: "" }),
      [slot]: code,
    }));
    setCoursesUsed((prev) => ({ ...prev, [code]: slot }));
    setLanded(code);
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragged(null)}
    >
      <section className="flex flex-col gap-x-6 gap-y-4 lg:flex-row">
        <div className="flex flex-shrink-0 flex-col">
          <PlanSettings />
          <div
            className={`grid ${
              sixthVisible
                ? "grid-cols-[1.25rem_repeat(6,auto)]"
                : "grid-cols-[1.25rem_repeat(5,auto)]"
            } gap-2 size-max flex-shrink-0`}
            ref={gridRef}
            data-testid="grid"
          >
            {rows.flatMap((term) => [
              <div
                key={term}
                data-row-label
                title={termName(term)}
                className="flex rotate-180 items-center justify-center whitespace-nowrap text-xs font-medium text-gray-500 [writing-mode:vertical-rl] dark:text-gray-300"
              >
                {term === "XX" ? XX_LABEL : `${term} · ${toSession(term, years)}`}
              </div>,
              ...columns.map((column) => {
                const slot = `${term}.${column}` as GridPositionBase;
                const code = coursesOnGrid[slot];
                return (
                  <Droppable
                    key={slot}
                    id={slot}
                    fits={dragged?.terms[term]}
                    picked={target === slot}
                    compact={sixthVisible}
                    sixth={column === 6}
                  >
                    {code ? (
                      <MakerCard
                        id={code}
                        code={code}
                        landed={landed === code}
                        compact={sixthVisible}
                        problem={problemOf[code]}
                        onRemove={() => removeSafely(code, slot)}
                        onToggleExtra={() => setCourses((prev) => toggleExtra(prev, code))}
                        onEdit={() => onEdit(code)}
                        {...courses[code]}
                      />
                    ) : (
                      <button
                        type="button"
                        aria-label={`${slot}: show courses that fit ${termName(term)}`}
                        aria-pressed={target === slot}
                        onClick={(e) => {
                          setPicked(target === slot ? null : slot);
                          showCourses();
                          // Pressed with a key: carry on where the courses are
                          if (e.detail === 0) {
                            document.querySelector<HTMLElement>("#course-bucket input")?.focus();
                          }
                        }}
                        className="size-full rounded-md text-sm text-gray-500 transition-colors hover:bg-green1/40 hover:text-green4 dark:text-gray-300 dark:hover:bg-green4/60 dark:hover:text-gray-50"
                      >
                        {slot}
                      </button>
                    )}
                  </Droppable>
                );
              }),
            ])}
          </div>
        </div>
        <CourseBucket
          {...courseFilters}
          result={result}
          problems={problems.length}
          target={target}
          onClearTarget={() => setPicked(null)}
          landed={landed}
          onAdd={addCourse}
          onEdit={onEdit}
        />
      </section>
      {createPortal(
        <DragOverlay>{dragged && <DraggedCard code={dragged.code} />}</DragOverlay>,
        document.body
      )}
      <WillYouGraduate
        result={result}
        curriculum={curriculum}
        problems={problems}
        onFind={(id) => {
          courseFilters.pickRequirement(id);
          showCourses();
        }}
      />
    </DndContext>
  );
};

export default CourseGrid;
