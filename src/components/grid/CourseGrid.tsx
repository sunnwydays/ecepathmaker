import { FC, useState, useEffect, useMemo, createRef, useReducer } from "react";
import {
  CourseGridProps,
  FilterState,
  ValidYearTerms,
  YearTerm,
  GridPosition,
  CoursesUsed,
  GridPositionBase,
  CourseCardPropsWithoutCode,
} from "../../types/types";
import {
    Droppable,
    MakerCard,
} from "../../utils/componentImports";
import { toPng } from 'html-to-image';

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
import Filter from "../forms/Filter";
import CurriculumPicker from "../forms/CurriculumPicker";
import { SixthToggle, YearFiveToggle } from "../forms/GridToggles";
import StudyYearPickers from "../forms/StudyYearPickers";
import { hasFifthYear, sixthFilled, studyTerms, withFifthYear } from "../../utils/emptyGrid";
import WillYouGraduate from "../info/WillYouGraduate";
import { getValidYearTerms } from "../../utils/getValidYearTerms";
import { getYearTerm } from "../../utils/getYearTerm";
import { readYears, saveYears, toSession } from "../../utils/magellan";
import Announcement from "../info/Announcement";
import NoCourses from "../info/NoCourses";
import { defaultFilters } from "../../utils/defaultFilters";
import { buttonSecondary, textLink } from "../../styles/ui";
import { addDependencies } from "../../utils/utilImports";
import { explainTerm, findGridProblems, termName } from "../../utils/gridProblems";
import { Notice, useQuickAdd } from "../../utils/useQuickAdd";
import TextInput from "../forms/TextInput";
import { emptyGrid, filterCourses } from "../../utils/utilImports";
import { evaluate, getMembership, hasFlag } from "../../requirements/evaluate";
import { useCurriculum, useLayoutContext } from "../layout/Layout";
import { clearExtra, toggleExtra } from "../../utils/extraCourses";

const XX_LABEL = "XX · Before 3rd yr";
const NOTICE_MS = 4000;
const FIVE_COLUMNS = [1, 2, 3, 4, 5];
const SIX_COLUMNS = [1, 2, 3, 4, 5, 6];

const CourseGrid: FC<CourseGridProps> = ({
  setCustomInfo,
  setPreqString,
  setCoreqString,
}) => {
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

  const rows: YearTerm[] = ["XX", ...studyTerms(coursesOnGrid)];
  const sixthVisible = showSixth || sixthFilled(coursesOnGrid);
  const columns = sixthVisible ? SIX_COLUMNS : FIVE_COLUMNS;
  // Read on every render, so a change in the Magellan view shows here
  const extended = hasFifthYear(coursesOnGrid);
  const years = readYears(extended);
  const [, rereadYears] = useReducer((n: number) => n + 1, 0);

  const [filters, setFilters] = useState<FilterState>({ ...defaultFilters });

  const [validYearTerms, setValidYearTerms] = useState<ValidYearTerms | null>(null);
  const [activeCourse, setActiveCourse] = useState<UniqueIdentifier | null>(null);

  // The card the user just moved: it fades in at its new spot (and only then)
  const [landed, setLanded] = useState<UniqueIdentifier | null>(null);
  useEffect(() => {
    if (landed === null) return;
    const timer = setTimeout(() => setLanded(null), 300);
    return () => clearTimeout(timer);
  }, [landed]);

  const curriculum = useCurriculum();

  // Group ids differ between curricula, so a stream filter cannot carry over
  useEffect(() => {
    setFilters((prev) =>
      prev.streams.length ? { ...prev, streams: [] } : prev
    );
  }, [curriculum.id]);
  const result = useMemo(
    () => evaluate(curriculum, { courses, coursesOnGrid, coursesUsed }),
    [curriculum, coursesOnGrid, courses, coursesUsed]
  );

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 2,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 5,
      },
    })
  );

  // Does not check prerequisites
  const removeCourseFromSlot = (code: UniqueIdentifier, slot: GridPosition) => {
    setCoursesOnGrid((prev) => {
      if (!slot) return prev;
      return { ...prev, [slot]: "" }
    });
    setCoursesUsed((prev) => ({
      ...prev,
      [code]: "" as GridPosition,
    }));
    setCourses((prev) => clearExtra(prev, [String(code)]));
  }

  const plan = { courses, coursesUsed, coursesOnGrid };
  const problems = useMemo(
    () => findGridProblems({ courses, coursesUsed, coursesOnGrid }),
    [courses, coursesUsed, coursesOnGrid]
  );

  // Something to tell the user, shown for a few seconds
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  const refuse = (message: string) => setNotice({ success: false, message });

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
      refuse(
        `${needing.join(", ")} need${needing.length === 1 ? "s" : ""} ${code}, so remove ${
          needing.length === 1 ? "it" : "them"
        } first`
      );
      return false;
    }
    removeCourseFromSlot(code, slot);
    return true;
  };

  const { add, addOnlyMatch } = useQuickAdd(filters, setFilters);
  const addCourse = (code: string) => {
    const result = add(code);
    if (result.success) setLanded(code);
    setNotice(result);
  };

  const handleDragStart = (e: DragStartEvent) => {
    setActiveCourse(e.active.id);
    const ValidYearTermsProps = {
      coursesOnGrid,
      coursesUsed,
      course: courses[e.active.id],
    };
    const validYearTerms = getValidYearTerms(ValidYearTermsProps);
    setValidYearTerms(validYearTerms);
  };

  const handleDragEnd = (e: DragEndEvent) => {
    setActiveCourse(null);
    setValidYearTerms(null);
    const { over, active } = e;
    const code = active.id;

    // jest testing good for setting objectives
    // console logging very useful for debugging here along with dev tools
    // also looking online for documentation, videos, and examples
    const sourceContainer = coursesUsed[code];
      
    if (!over) {
      // a card dropped from the bucket onto nothing has not moved
      if (removeSafely(code, sourceContainer) && sourceContainer) setLanded(code);
      return;
    }

    const yearTerm = getYearTerm(over.id as GridPosition);
    if (validYearTerms && !validYearTerms[yearTerm]) {
      refuse(
        explainTerm(String(code), yearTerm, plan) ??
          `${code} cannot be taken in ${termName(yearTerm)}`
      );
      return;
    }

    // same slot
    if (sourceContainer === over.id) return;

    addDependencies({code, courses, dependencies, setDependencies});

    const courseAtDestination =
      coursesOnGrid[over.id as keyof typeof coursesOnGrid];

    // Remove the course at destination if it doesn't have dependencies on grid
    if (courseAtDestination && 
        !removeSafely(courseAtDestination, over.id as GridPosition)) {
      return;
    }

    // Functional updater form (with prev) to use most up-to-date state, no batch
    setCoursesOnGrid((prev) => ({
      ...prev,
      [over.id]: code,
      ...(sourceContainer && { [sourceContainer]: "" }),
    }));

    setLanded(code);

    // put active course at the destination
    setCoursesUsed((prev) => ({
      ...prev,
      [code]: over.id as GridPosition,
    }));
  };

  // Clear goes straight through; the announcement offers Undo for a few seconds
  const UNDO_MS = 5000;
  const [undo, setUndo] = useState<{
    courses: typeof courses;
    coursesUsed: typeof coursesUsed;
    coursesOnGrid: typeof coursesOnGrid;
  } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const undoClear = () => {
    if (!undo) return;
    setCourses(undo.courses);
    setCoursesUsed(undo.coursesUsed);
    setCoursesOnGrid(undo.coursesOnGrid);
    setUndo(null);
  };

  const clearGrid = () => {
    setUndo({ courses, coursesUsed, coursesOnGrid });

    setCoursesUsed(() => {
      const posMap: CoursesUsed = {};
      Object.keys(courses).forEach((courseCode) => (posMap[courseCode] = ""));
      return posMap;
    });
    setCoursesOnGrid(hasFifthYear(coursesOnGrid) ? withFifthYear(emptyGrid) : emptyGrid);
    setCourses((prev) => clearExtra(prev, Object.keys(prev)));
  };

  const screenshotRef = createRef<HTMLDivElement>();
  const [screenshotFailed, setScreenshotFailed] = useState(false);

  const handleCapture = async () => {
    if (!screenshotRef.current) return;

    try {
      const dataUrl = await toPng(screenshotRef.current, { cacheBust: true });

      const link = document.createElement('a');
      link.download = 'pathmaker.png';
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error('Could not generate layout screenshot', error);
      setScreenshotFailed(true);
      setTimeout(() => setScreenshotFailed(false), 2000);
    }
  };

  const sortCourses = (a: [string, GridPosition], b: [string, GridPosition]) => {
    const codeA = a[0];
    const codeB = b[0];
    const courseA = courses[codeA];
    const courseB = courses[codeB];

    // Group order in the curriculum (ascending), no group last
    const firstGroupIndex = (code: string, course: CourseCardPropsWithoutCode) => {
      const indices = getMembership(curriculum, code, course).groups
        .map((id) => curriculum.groups.findIndex((g) => g.id === id))
        .filter((i) => i >= 0);
      return indices.length ? Math.min(...indices) : Infinity;
    };
    const groupA = firstGroupIndex(codeA, courseA);
    const groupB = firstGroupIndex(codeB, courseB);

    if (groupA !== groupB) {
      return groupA - groupB;
    }

    // Rank: SciMath > CS non-HSS > HSS > Has prereqs > Others
    const getPriority = (code: string, c: CourseCardPropsWithoutCode) => {
      if (hasFlag(curriculum, "isSciMath", code, c)) return 1;
      if (c.isHSS) return 3;
      if (c.isCS) return 2;
      if (c.preq && c.preq.length > 0) return 4;
      return 5;
    };

    const priorityA = getPriority(codeA, courseA);
    const priorityB = getPriority(codeB, courseB);

    if (priorityA !== priorityB) {
      return priorityA - priorityB;
    }

    // Alphabetical
    return codeA.localeCompare(codeB);
  };

  const problemOf = Object.fromEntries(problems.map((p) => [p.code, p.message]));

  // The filter panel is below, so say here when it is hiding courses
  const activeFilters = [
    ...(filters.streams.length
      ? [`stream ${[...filters.streams].sort().join(", ")}`]
      : []),
    ...(!filters.availableF ? ["not fall only"] : []),
    ...(!filters.availableS ? ["not winter only"] : []),
    ...(filters.isKernel ? ["kernel"] : []),
    ...(filters.isCS ? ["CS"] : []),
    ...(filters.isHSS ? ["HSS"] : []),
    ...(filters.isSciMath ? ["Sci/Math"] : []),
    ...(filters.isArtSci ? ["ArtSci"] : []),
    ...(filters.isEng ? ["Engi"] : []),
  ];

  return (
    <DndContext
      onDragEnd={handleDragEnd}
      onDragStart={handleDragStart}
      sensors={sensors}
    >
      <section className="flex lg:flex-row flex-col gap-x-6 gap-y-4">
        <div className="flex flex-col flex-shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-x-4 w-full">
          <CurriculumPicker />
          <div className="flex items-center gap-5">
            <YearFiveToggle />
            <SixthToggle />
          </div>
        </div>
        {/* As wide as the grid: wraps instead of widening the column */}
        <div className="flex w-0 min-w-full flex-wrap items-center gap-x-6">
          <StudyYearPickers
            years={years}
            extended={extended}
            onChange={(next) => {
              saveYears(extended, next);
              rereadYears();
            }}
          />
        </div>
        <div
          className={`grid ${
            sixthVisible
              ? "grid-cols-[1.25rem_repeat(6,auto)]"
              : "grid-cols-[1.25rem_repeat(5,auto)]"
          } gap-2 size-max flex-shrink-0`}
          ref={screenshotRef}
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
              const courseCode = coursesOnGrid[slot];
              const valid = validYearTerms?.[term] ?? true;
              return (
                <Droppable
                  key={slot}
                  id={slot}
                  valid={valid}
                  compact={sixthVisible}
                  sixth={column === 6}
                >
                  {courseCode ? (
                    <MakerCard
                      valid={valid}
                      id={courseCode}
                      code={courseCode}
                      landed={landed === courseCode}
                      compact={sixthVisible}
                      problem={problemOf[courseCode]}
                      onRemove={() => removeSafely(courseCode, slot)}
                      onToggleExtra={() =>
                        setCourses((prev) => toggleExtra(prev, courseCode))
                      }
                      setCustomInfo={setCustomInfo}
                      setPreqString={setPreqString}
                      setCoreqString={setCoreqString}
                      {...courses[courseCode]}
                    />
                  ) : (
                    slot
                  )}
                </Droppable>
              );
            }),
          ])}
        </div>
        </div>
        <div className="min-w-0 flex-1" id="course-bucket">
          {/* Courses to choose from */}
          <h2 className="lg:block hidden mb-1 text-xl font-medium text-center dark:text-gray-50">
            👈 Drag courses into the grid
          </h2>
          <p className="lg:block hidden text-center mb-1 dark:text-gray-50">
            🔍 Click a course for details and to add it
          </p>
          <div className="lg:mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("requirements")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
              className={`${buttonSecondary} flex-1 whitespace-nowrap`}
              data-testid="requirement-progress"
            >
              {result.graduates && !problems.length
                ? "🎓 Requirements met"
                : `${result.results.filter((r) => r.met).length}/${result.results.length} requirements ↓`}
            </button>
            <button
              onClick={handleCapture}
              className={`${buttonSecondary} flex-1 text-green3 dark:text-green2`}
            >
              Screenshot
            </button>
            <button
              onClick={clearGrid}
              data-testid="clear-grid"
              className={`${buttonSecondary} flex-1 text-comp3 dark:text-comp2`}
            >
              Clear
            </button>
          </div>
          <h2 className="lg:hidden block my-2 text-lg text-center dark:text-gray-50">
            ☝️ Hold and drag courses into the grid,
            <br />
            🔍 Tap a course for details and to add it
          </h2>
          <form
            className="mt-3"
            onSubmit={(e) => {
              e.preventDefault();
              setNotice(addOnlyMatch());
            }}
          >
            <TextInput
              name="searchTerm"
              value={filters.searchTerm}
              placeholder="Search by code or name"
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, searchTerm: e.target.value }))
              }
              testId="filter-search"
              searchIcon
            />
          </form>
          <p className="mt-2 text-center text-xs text-gray-500 dark:text-gray-300">
            {activeFilters.length ? (
              <>
                Showing {activeFilters.join(" + ")}{" "}
                <button
                  type="button"
                  onClick={() => setFilters({ ...defaultFilters })}
                  className={`ml-1 ${textLink}`}
                >
                  Show all
                </button>
              </>
            ) : (
              "🍂 fall only · ❄️ winter only · (k) kernel · colour = stream"
            )}
          </p>
          <div
            className="
                        flex flex-wrap gap-2 
                        lg:max-h-[33rem] max-h-[22rem]
                        lg:w-full w-wps 
                        overflow-y-auto
                        justify-center content-start
                        mt-2 pt-1
                    "
            data-testid="bucket"
          >
            {(() => {
              const filteredCourses = Object.entries(coursesUsed)
                .filter(([courseCode]) => filterCourses(filters, courseCode, courses[courseCode], curriculum));
              const unusedFilteredCourses = filteredCourses
                .filter(([, isUsed]) => !isUsed);

              const sortedUnused = [...unusedFilteredCourses].sort(sortCourses);

              return sortedUnused.length ? (
                sortedUnused.map(([courseCode]) => (
                  <MakerCard
                    valid={true}
                    key={courseCode}
                    id={courseCode}
                    code={courseCode}
                    landed={landed === courseCode}
                    onAdd={() => addCourse(courseCode)}
                    setCustomInfo={setCustomInfo}
                    setPreqString={setPreqString}
                    setCoreqString={setCoreqString}
                    {...courses[courseCode]}
                  />
                ))
              ) : (
                filteredCourses.length ? (
                  // print the courses that match
                  <ul className="
                                    text-neutral3 italic select-none
                                    list-disc list-inside"
                  >
                    Courses on grid that match the filter: {
                      filteredCourses.map(([courseCode, pos]) => (
                        <li className="not-italic" key={courseCode}>
                          {pos}: {courseCode} - {courses[courseCode].name}
                        </li>
                      ))
                    }
                  </ul>
                ) : (
                <NoCourses onReset={() => setFilters({ ...defaultFilters })} />
                )
              );
            })()}
          </div>
        </div>
      </section>
      {createPortal(
        <DragOverlay>
          {activeCourse && (
            <MakerCard
              valid={true}
              overlay
              id={activeCourse as string}
              code={activeCourse as string}
              setCustomInfo={setCustomInfo}
              setPreqString={setPreqString}
              setCoreqString={setCoreqString}
              {...courses[activeCourse]}
            />
          )}
        </DragOverlay>,
        document.body
      )}
      {notice && (
        <Announcement success={notice.success} duration={NOTICE_MS}>
          {notice.message}
        </Announcement>
      )}
      {undo && (
        <Announcement success duration={UNDO_MS} action={{ label: "Undo", onClick: undoClear }}>
          Grid cleared
        </Announcement>
      )}
      {screenshotFailed && <Announcement>Could not take the screenshot</Announcement>}
      <Filter
        filters={filters}
        setFilters={setFilters}
        hideSearch
        onSubmit={() => setNotice(addOnlyMatch())}
      />
      <WillYouGraduate
        result={result}
        curriculum={curriculum}
        problems={problems}
        onFind={(wanted) => {
          setFilters({ ...defaultFilters, ...wanted });
          document
            .getElementById("course-bucket")
            ?.scrollIntoView?.({ behavior: "smooth", block: "center" });
        }}
      />
    </DndContext>
  );
};

export default CourseGrid;
