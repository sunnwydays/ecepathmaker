import { FC, ReactNode, useEffect, useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import mockCourses from "../../data/mockCourses";
import {
  MagellanArea,
  magellanAreas,
  magellanCapstones,
  magellanOnlyNames,
} from "../../data/magellanForm";
import { ecePre2026 } from "../../requirements/curricula/ecePre2026";
import { emptyState, input } from "../../styles/ui";
import {
  AreaCourse,
  BOXES,
  buildMagellanForm,
  defaultYears,
  GRID_TERMS,
  plannedInArea,
  sessionLabel,
  StudyYears,
  toSession,
  TypedCourse,
} from "../../utils/magellan";
import CurriculumPicker from "../forms/CurriculumPicker";
import ViewToggle from "../forms/ViewToggle";
import Announcement from "../info/Announcement";
import { useCurriculum, useLayoutContext } from "../layout/Layout";

const YEARS_KEY = "magellanYears";
const MAX_GAP = 3;

const SHOW_KEY = "magellanShow";
const SHOW = [
  { id: "all", label: "All courses" },
  { id: "mine", label: "Only mine" },
] as const;
type Show = (typeof SHOW)[number]["id"];

const readYears = (): StudyYears => {
  try {
    const saved = JSON.parse(localStorage.getItem(YEARS_KEY) ?? "null");
    if (
      Number.isInteger(saved?.third) &&
      Number.isInteger(saved?.fourth) &&
      saved.fourth > saved.third &&
      saved.fourth <= saved.third + MAX_GAP
    ) {
      return { third: saved.third, fourth: saved.fourth };
    }
  } catch {
    // unreadable: use the default
  }
  return defaultYears();
};

// H1 is a half course at St. George, which is what nearly every course is
const magellanCode = (code: string) =>
  /H\d$/.test(code) ? code : `${code}H1`;

/** Stands in for Magellan's session dropdown: shows what to pick there. */
const Session: FC<{ value?: string }> = ({ value }) => (
  <span
    title={value && sessionLabel(value)}
    className={`inline-block w-16 shrink-0 rounded border px-1.5 text-center text-sm tabular-nums ${
      value
        ? "border-green3 bg-green3 font-semibold text-white"
        : "border-neutral3 text-gray-500 dark:border-gray-500 dark:text-gray-400"
    }`}
  >
    {value ?? "Select"}
  </span>
);

/** The session to pick, with the term spelled out */
const LabelledSession: FC<{ value: string }> = ({ value }) => (
  <span className="flex shrink-0 items-center gap-2">
    <Session value={value} />
    <span className="w-24 text-sm">{sessionLabel(value)}</span>
  </span>
);

const KERNEL = "bg-[#ffff99] dark:bg-yellow-200/25";
const CODE = "text-[#0000a8] dark:text-blue-200";
const courseName = (code: string) =>
  mockCourses[code]?.name ?? magellanOnlyNames[code];

const Section: FC<{ title: string; children?: ReactNode }> = ({ title, children }) => (
  <section className="mt-8" aria-label={title}>
    <h3 className="bg-[#e2eaf9] px-1 text-lg font-bold text-[#001f4e] dark:bg-gray-600 dark:text-gray-50">
      {title}
    </h3>
    {children}
  </section>
);

const Column: FC<{
  area: MagellanArea;
  term: "F" | "S";
  sessions: Record<string, string>;
}> = ({ area, term, sessions }) => {
  const other = term === "F" ? "S" : "F";
  const kernels = area.kernels[term];
  const inOther = [...area.kernels[other], ...area.others[other]];

  return (
    <ul>
      {[...kernels, ...area.others[term]].map((code, i) => {
        const session = sessions[code];
        return (
          <li key={code} className="flex items-center gap-2 py-0.5">
            <Session value={session} />
            <span
              className={`flex-1 px-1 leading-snug ${
                i < kernels.length ? KERNEL : ""
              } ${session ? "font-semibold" : ""} ${
                inOther.includes(code) ? "underline underline-offset-2" : ""
              }`}
            >
              <span className={CODE}>
                {magellanCode(code)}
                {term}
              </span>
              : {courseName(code)}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

/** Only the planned courses of an area, one row each */
const PlannedRows: FC<{ courses: AreaCourse[] }> = ({ courses }) => (
  <ul className="mt-1">
    {courses.map(({ code, column, session, kernel }) => (
      <li key={code} className="flex items-center gap-2 py-0.5">
        <LabelledSession value={session} />
        <span className={`px-1 leading-snug ${kernel ? KERNEL : ""}`}>
          <span className={`font-semibold ${CODE}`}>
            {magellanCode(code)}
            {column}
          </span>
          : {courseName(code)}
        </span>
      </li>
    ))}
  </ul>
);

const TypedRows: FC<{
  courses: TypedCourse[];
  boxes: number;
  // Leaves out the boxes with nothing to type in
  onlyMine: boolean;
  onCopyFailed: () => void;
}> = ({ courses, boxes, onlyMine, onCopyFailed }) => {
  const [copied, setCopied] = useState("");
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
    } catch (err) {
      console.error("Failed to copy:", err);
      onCopyFailed();
    }
  };

  return (
    <ul className="mt-2 flex flex-col gap-2">
      {Array.from({ length: onlyMine ? courses.length : Math.max(boxes, courses.length) }, (_, i) => {
        const course = courses[i];
        const code = course && magellanCode(course.code);
        return (
          <li key={i} className="flex items-center gap-2">
            <span className="flex h-8 w-44 shrink-0 items-center justify-between rounded border border-neutral3 bg-white pl-2 pr-1 font-mono text-sm dark:border-gray-500 dark:bg-gray-800">
              {course && !course.placeholder && (
                <>
                  <span className="select-all">{code}</span>
                  <button
                    type="button"
                    onClick={() => copy(code)}
                    aria-label={copied === code ? `Copied ${code}` : `Copy ${code}`}
                    className="rounded p-1 hover:bg-neutral1 dark:hover:bg-gray-600"
                  >
                    {copied === code ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </>
              )}
            </span>
            {onlyMine ? (
              <LabelledSession value={course.session} />
            ) : (
              <Session value={course?.session} />
            )}
            {course && (
              <span className="text-sm">
                {course.placeholder
                  ? `${course.code} is a placeholder: pick a real course`
                  : course.name}
                {i >= boxes && (
                  <strong className="text-comp3 dark:text-comp1">
                    {" "}
                    (no box left for this one in Magellan)
                  </strong>
                )}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
};

const typedSections = [
  { id: "otherDepartment", title: "Technical Elective from another engineering department" },
  { id: "freeElective", title: "Free Electives" },
  { id: "hssCs", title: "Humanities & Social Science (HSS) / Complementary Studies (CS)" },
] as const;

// A read-only copy of Magellan's "Edit Profile" page with the plan filled in,
// to keep next to the real one while entering it there. "Only mine" drops
// everything that needs no input.
const MagellanView: FC = () => {
  const { courses, coursesOnGrid } = useLayoutContext();
  const curriculum = useCurriculum();

  const [years, setYears] = useState<StudyYears>(readYears);
  useEffect(() => {
    localStorage.setItem(YEARS_KEY, JSON.stringify(years));
  }, [years]);

  const [show, setShow] = useState<Show>(() =>
    localStorage.getItem(SHOW_KEY) === "mine" ? "mine" : "all"
  );
  useEffect(() => {
    localStorage.setItem(SHOW_KEY, show);
  }, [show]);
  const onlyMine = show === "mine";

  const [copyFailed, setCopyFailed] = useState(false);
  useEffect(() => {
    if (!copyFailed) return;
    const timer = setTimeout(() => setCopyFailed(false), 2000);
    return () => clearTimeout(timer);
  }, [copyFailed]);

  const form = useMemo(
    () => buildMagellanForm(coursesOnGrid, courses, years),
    [coursesOnGrid, courses, years]
  );

  if (curriculum.id !== ecePre2026.id) {
    return (
      <div className="dark:text-gray-50">
        <CurriculumPicker />
        <p className={emptyState}>
          The Magellan view only covers students admitted before Fall 2026 for now.
        </p>
      </div>
    );
  }

  const now = new Date().getFullYear();
  // Always offers the saved year, however old it is
  const thirdOptions = [
    ...new Set([years.third, ...Array.from({ length: 7 }, (_, i) => now - 3 + i)]),
  ].sort();
  const onCopyFailed = () => setCopyFailed(true);
  const nothingPlanned =
    onlyMine &&
    !Object.keys(form.sessions).length &&
    !form.economics &&
    !form.capstone &&
    typedSections.every(({ id }) => !form[id].length);

  return (
    <div className="dark:text-gray-50" data-testid="magellan-view">
      <div className="flex flex-wrap items-center gap-x-6">
        <CurriculumPicker />
        <label className="mb-4 flex items-center gap-2">
          <span className="font-medium">3rd year starts</span>
          <select
            value={years.third}
            onChange={(e) => {
              const third = Number(e.target.value);
              // Keep the gap (PEY or not) when the start moves
              setYears((prev) => ({ third, fourth: third + prev.fourth - prev.third }));
            }}
            data-testid="third-year"
            className={`${input} py-1.5`}
          >
            {thirdOptions.map((year) => (
              <option key={year} value={year}>
                Fall {year}
              </option>
            ))}
          </select>
        </label>
        <label className="mb-4 flex items-center gap-2">
          <span className="font-medium">4th year starts</span>
          <select
            value={years.fourth}
            onChange={(e) => {
              const fourth = Number(e.target.value);
              setYears((prev) => ({ ...prev, fourth }));
            }}
            data-testid="fourth-year"
            className={`${input} py-1.5`}
          >
            {Array.from({ length: MAX_GAP }, (_, i) => years.third + 1 + i).map((year) => (
              <option key={year} value={year}>
                Fall {year}
                {year === years.third + 1 ? " (no gap)" : ""}
                {year === years.third + 2 ? " (PEY in between)" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      <dl className="flex flex-wrap gap-x-6 gap-y-2" data-testid="session-key">
        {GRID_TERMS.map((term) => {
          const session = toSession(term, years);
          return (
            <div key={term} className="flex items-center gap-2">
              <dt className="font-medium">{term}</dt>
              <dd className="flex items-center gap-2 text-sm">
                <Session value={session} />
                {sessionLabel(session)}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-3 mb-6 text-sm text-gray-600 dark:text-gray-300">
        Same order as Magellan's Edit Profile page. Pick the green sessions there.
        Kernels are yellow{onlyMine ? "" : ", and underlined courses run in both terms"}.
        Courses in your XX row are left out.
      </p>
      <ViewToggle label="Courses to show" options={SHOW} value={show} onChange={setShow} />

      {/* The sections bring their own top margin */}
      <div className="-mt-6">
        {nothingPlanned && (
          <p className={`${emptyState} mt-6`}>
            Nothing to enter yet. Add courses to the planner grid first.
          </p>
        )}

        {magellanAreas.map((area) => {
          const planned = plannedInArea(area, form.sessions);
          if (onlyMine && !planned.length) return null;
          return (
            <Section key={area.title} title={area.title}>
              {onlyMine ? (
                <PlannedRows courses={planned} />
              ) : (
                <div className="mt-1 grid grid-cols-2 gap-x-4">
                  <Column area={area} term="F" sessions={form.sessions} />
                  <Column area={area} term="S" sessions={form.sessions} />
                </div>
              )}
            </Section>
          );
        })}

        {(!onlyMine || form.economics) && (
          <Section title="Engineering Economics (ECE472)">
            <div className="mt-2">
              {onlyMine && form.economics ? (
                <LabelledSession value={form.economics} />
              ) : (
                <Session value={form.economics} />
              )}
            </div>
          </Section>
        )}

        {(!onlyMine || form.capstone) && (
          <Section title="Capstone Course">
            {onlyMine && form.capstone ? (
              <div className="mt-2 flex items-center gap-2">
                <LabelledSession value={form.capstone.session} />
                <span className={`px-1 font-semibold ${CODE}`}>{form.capstone.code}Y1</span>
              </div>
            ) : (
              <div className="mt-2 flex items-center gap-4">
                {magellanCapstones.map(([code]) => {
                  const chosen = form.capstone?.code === code;
                  return (
                    <span key={code} className={chosen ? "font-semibold" : ""}>
                      <span aria-hidden>{chosen ? "◉" : "○"}</span> {code}Y1
                      {chosen && <span className="sr-only"> (selected)</span>}
                    </span>
                  );
                })}
                <Session value={form.capstone?.session} />
              </div>
            )}
          </Section>
        )}

        {typedSections.map(
          ({ title, id }) =>
            (!onlyMine || form[id].length > 0) && (
              <Section key={id} title={title}>
                <TypedRows
                  courses={form[id]}
                  boxes={BOXES[id]}
                  onlyMine={onlyMine}
                  onCopyFailed={onCopyFailed}
                />
              </Section>
            )
        )}
      </div>

      {copyFailed && (
        <Announcement>Could not copy. Select the code and copy it yourself</Announcement>
      )}
    </div>
  );
};

export default MagellanView;
