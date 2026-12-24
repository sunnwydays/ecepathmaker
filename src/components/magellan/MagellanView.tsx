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
  BOXES,
  buildMagellanForm,
  defaultYears,
  GRID_TERMS,
  sessionLabel,
  StudyYears,
  toSession,
  TypedCourse,
} from "../../utils/magellan";
import CurriculumPicker from "../forms/CurriculumPicker";
import Announcement from "../info/Announcement";
import { useCurriculum, useLayoutContext } from "../layout/Layout";

const YEARS_KEY = "magellanYears";
const MAX_GAP = 3;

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
        const name = mockCourses[code]?.name ?? magellanOnlyNames[code];
        return (
          <li key={code} className="flex items-center gap-2 py-0.5">
            <Session value={session} />
            <span
              className={`flex-1 px-1 leading-snug ${
                i < kernels.length ? "bg-[#ffff99] dark:bg-yellow-200/25" : ""
              } ${session ? "font-semibold" : ""} ${
                inOther.includes(code) ? "underline underline-offset-2" : ""
              }`}
            >
              <span className="text-[#0000a8] dark:text-blue-200">
                {magellanCode(code)}
                {term}
              </span>
              : {name}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

const TypedRows: FC<{
  courses: TypedCourse[];
  boxes: number;
  onCopyFailed: () => void;
}> = ({ courses, boxes, onCopyFailed }) => {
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
      {Array.from({ length: Math.max(boxes, courses.length) }, (_, i) => {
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
            <Session value={course?.session} />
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

// A read-only copy of Magellan's "Edit Profile" page with the plan filled in,
// to keep next to the real one while entering it there.
const MagellanView: FC = () => {
  const { courses, coursesOnGrid } = useLayoutContext();
  const curriculum = useCurriculum();

  const [years, setYears] = useState<StudyYears>(readYears);
  useEffect(() => {
    localStorage.setItem(YEARS_KEY, JSON.stringify(years));
  }, [years]);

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
      <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
        Same order as Magellan's Edit Profile page. Pick the green sessions there.
        Kernels are yellow, and underlined courses run in both terms. Courses in
        your XX row are left out.
      </p>

      {magellanAreas.map((area) => (
        <Section key={area.title} title={area.title}>
          <div className="mt-1 grid grid-cols-2 gap-x-4">
            <Column area={area} term="F" sessions={form.sessions} />
            <Column area={area} term="S" sessions={form.sessions} />
          </div>
        </Section>
      ))}

      <Section title="Engineering Economics (ECE472)">
        <div className="mt-2">
          <Session value={form.economics} />
        </div>
      </Section>

      <Section title="Capstone Course">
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
      </Section>

      <Section title="Technical Elective from another engineering department">
        <TypedRows
          courses={form.otherDepartment}
          boxes={BOXES.otherDepartment}
          onCopyFailed={onCopyFailed}
        />
      </Section>

      <Section title="Free Electives">
        <TypedRows
          courses={form.freeElective}
          boxes={BOXES.freeElective}
          onCopyFailed={onCopyFailed}
        />
      </Section>

      <Section title="Humanities & Social Science (HSS) / Complementary Studies (CS)">
        <TypedRows courses={form.hssCs} boxes={BOXES.hssCs} onCopyFailed={onCopyFailed} />
      </Section>

      {copyFailed && (
        <Announcement>Could not copy. Select the code and copy it yourself</Announcement>
      )}
    </div>
  );
};

export default MagellanView;
