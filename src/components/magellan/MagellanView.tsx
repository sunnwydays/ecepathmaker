import {
  createContext,
  FC,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import mockCourses from "../../data/mockCourses";
import {
  MagellanArea,
  magellanAreas,
  magellanCapstones,
  magellanOnlyNames,
} from "../../data/magellanForm";
import { ecePre2026 } from "../../requirements/curricula/ecePre2026";
import { evaluate } from "../../requirements/evaluate";
import { buttonPrimary, emptyState, input, panelEdge, textLink } from "../../styles/ui";
import {
  AreaCourse,
  BOXES,
  buildMagellanForm,
  defaultYears,
  plannedInArea,
  sessionLabel,
  StudyYears,
  toSession,
  TypedCourse,
} from "../../utils/magellan";
import { findGridProblems } from "../../utils/gridProblems";
import CurriculumPicker from "../forms/CurriculumPicker";
import ViewToggle from "../forms/ViewToggle";
import Announcement from "../info/Announcement";
import { useCurriculum, useFluidPage, useLayoutContext } from "../layout/Layout";
import { hasFifthYear, SLOTS, studyTerms } from "../../utils/emptyGrid";

const MAGELLAN_URL = "https://magellan.ece.toronto.edu";
const YEARS_KEY = "magellanYears";
const EXTENDED_YEARS_KEY = "magellanYearsExtended";
const MAX_GAP = 3;

const SHOW_KEY = "magellanShow";
const SHOW = [
  { id: "all", label: "All courses" },
  { id: "mine", label: "Only mine" },
] as const;
type Show = (typeof SHOW)[number]["id"];

// Which courses the student has already entered in Magellan, with the session
// they were entered for: moving a course to another term unticks it.
const ENTERED_KEY = "magellanEntered";
type Entered = Record<string, string>;
const readEntered = (): Entered => {
  try {
    return JSON.parse(localStorage.getItem(ENTERED_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
};
const EnteredContext = createContext<{
  entered: Entered;
  toggle: (code: string, session: string) => void;
}>({ entered: {}, toggle: () => {} });

const validGap = (start: number, next: number) =>
  Number.isInteger(next) && next > start && next <= start + MAX_GAP;

const readYears = (extended: boolean): StudyYears => {
  // Keep the usual PEY gap separate from a plan that includes courses on PEY.
  const key = extended ? EXTENDED_YEARS_KEY : YEARS_KEY;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Number.isInteger(saved?.third) && validGap(saved.third, saved.fourth) &&
        (!extended || validGap(saved.fourth, saved.fifth))) {
      return saved;
    }
  } catch {
    // unreadable: use the default
  }
  if (!extended) return defaultYears();
  const { third } = readYears(false);
  return { third, fourth: third + 1, fifth: third + 2 };
};

const YearStart: FC<{
  label: string;
  testId: string;
  previous: number;
  value: number;
  onChange: (year: number) => void;
}> = ({ label, testId, previous, value, onChange }) => (
  <label className="mb-4 flex items-center gap-2">
    <span className="font-medium">{label}</span>
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      data-testid={testId}
      className={`${input} py-1.5`}
    >
      {Array.from({ length: MAX_GAP }, (_, i) => previous + 1 + i).map((year) => (
        <option key={year} value={year}>
          Fall {year}
          {year === previous + 1 ? " (no gap)" : ""}
          {year === previous + 2 ? " (PEY in between)" : ""}
        </option>
      ))}
    </select>
  </label>
);

// H1 is a half course at St. George, which is what nearly every course is
const magellanCode = (code: string) =>
  /H\d$/.test(code) ? code : `${code}H1`;

const sessionBox =
  "inline-block w-[4.5rem] shrink-0 rounded border px-1 text-center text-sm tabular-nums";

/**
 * Stands in for Magellan's session dropdown: shows what to pick there. With a
 * course code it is also a button that ticks the course off as entered.
 */
const Session: FC<{ value?: string; code?: string }> = ({ value, code }) => {
  const { entered, toggle } = useContext(EnteredContext);
  if (!value || !code) {
    return (
      <span
        title={value && sessionLabel(value)}
        className={`${sessionBox} ${
          value
            ? "border-green3 bg-green3 font-semibold text-white"
            : "border-neutral3 text-gray-500 dark:border-gray-500 dark:text-gray-400"
        }`}
      >
        {value ?? "Select"}
      </span>
    );
  }
  const done = entered[code] === value;
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={`${code} entered in Magellan, ${sessionLabel(value)}`}
      title={`${sessionLabel(value)}. ${done ? "Entered: click to undo" : "Click once you have entered it"}`}
      onClick={() => toggle(code, value)}
      className={`${sessionBox} flex items-center justify-center gap-1 font-semibold transition-colors ${
        done
          ? "border-green3 bg-green1/40 text-green4 dark:bg-transparent dark:text-green1"
          : "border-green3 bg-green3 text-white hover:bg-green4"
      }`}
    >
      {done && <Check aria-hidden size={14} strokeWidth={3} />}
      <span>{value}</span>
    </button>
  );
};

/** The session to pick, with the term spelled out */
const LabelledSession: FC<{ value: string; code: string }> = ({ value, code }) => (
  <span className="flex shrink-0 items-center gap-2">
    <Session value={value} code={code} />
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
            <Session value={session} code={code} />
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
        <LabelledSession value={session} code={code} />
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
          <li key={i} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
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
              <LabelledSession value={course.session} code={course.code} />
            ) : (
              <Session value={course?.session} code={course?.code} />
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
  // It has to fit next to the real Magellan in half a window
  useFluidPage();
  const { courses, coursesUsed, coursesOnGrid } = useLayoutContext();
  const curriculum = useCurriculum();

  const extended = hasFifthYear(coursesOnGrid);
  const [years, setYears] = useState(() => readYears(extended));
  useEffect(() => {
    localStorage.setItem(extended ? EXTENDED_YEARS_KEY : YEARS_KEY, JSON.stringify(years));
  }, [extended, years]);

  // Keep the gaps between study years when moving an earlier start.
  const moveYears = (third: number, fourth: number) => {
    const fifth = fourth + (years.fifth ?? years.fourth + 1) - years.fourth;
    setYears(extended ? { third, fourth, fifth } : { third, fourth });
  };

  const [show, setShow] = useState<Show>(() =>
    localStorage.getItem(SHOW_KEY) === "mine" ? "mine" : "all"
  );
  useEffect(() => {
    localStorage.setItem(SHOW_KEY, show);
  }, [show]);
  const onlyMine = show === "mine";

  const [entered, setEntered] = useState<Entered>(readEntered);
  useEffect(() => {
    localStorage.setItem(ENTERED_KEY, JSON.stringify(entered));
  }, [entered]);
  const enteredContext = useMemo(
    () => ({
      entered,
      toggle: (code: string, session: string) =>
        setEntered((prev) => {
          const { [code]: before, ...rest } = prev;
          return before === session ? rest : { ...rest, [code]: session };
        }),
    }),
    [entered]
  );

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

  // What Magellan would complain about, so it can be fixed on the grid first
  const warnings = useMemo(() => {
    const { results } = evaluate(curriculum, { courses, coursesUsed, coursesOnGrid });
    const unmet = results.filter((r) => !r.met).map((r) => r.label);
    const overloaded = studyTerms(coursesOnGrid).filter(
      (term) => SLOTS.every((n) => coursesOnGrid[`${term}.${n}`])
    );
    return [
      ...findGridProblems({ courses, coursesUsed, coursesOnGrid }).map((p) => p.message),
      ...(unmet.length ? [`Requirements not met yet: ${unmet.join(", ")}`] : []),
      ...overloaded.map(
        (term) =>
          `${term} has 6 courses. Preregistration takes 5 per term and may drop one at random`
      ),
    ];
  }, [curriculum, courses, coursesUsed, coursesOnGrid]);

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
  // Every course to enter, with its session
  const toEnter: [string, string][] = [
    ...Object.entries(form.sessions),
    ...(form.economics ? [["ECE472", form.economics] as [string, string]] : []),
    ...(form.capstone
      ? [[form.capstone.code, form.capstone.session] as [string, string]]
      : []),
    ...typedSections.flatMap(({ id }) =>
      form[id].map((c): [string, string] => [c.code, c.session])
    ),
  ];
  const done = toEnter.filter(([code, session]) => entered[code] === session).length;
  const nothingPlanned = !toEnter.length;

  return (
    <EnteredContext.Provider value={enteredContext}>
    <div className="dark:text-gray-50" data-testid="magellan-view">
      <div
        className={`mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 bg-green1 bg-opacity-25 p-4 dark:bg-green4 dark:bg-opacity-40 ${panelEdge}`}
      >
        <ol className="min-w-60 max-w-3xl flex-1 list-decimal space-y-1 pl-5 text-sm">
          <li>
            Open Magellan beside this page, then go to View Profile and Edit Profile
            on your <b className="font-semibold">main</b> profile.
          </li>
          <li>
            Pick each green session there, then click it here to tick it off.
          </li>
          <li>
            Press Evaluate, then Save Profile, before{" "}
            <b className="font-semibold">January 30, 11:59 pm</b>. Only ECE courses
            go to ACORN by themselves: add the others there yourself.
          </li>
        </ol>
        <a
          href={MAGELLAN_URL}
          target="_blank"
          rel="noreferrer"
          className={`flex items-center gap-2 ${buttonPrimary}`}
        >
          Open Magellan <ExternalLink aria-hidden size={16} />
        </a>
      </div>
      {!nothingPlanned && warnings.length > 0 && (
        <div
          role="note"
          className={`mb-6 bg-comp1 bg-opacity-20 p-4 text-sm ${panelEdge}`}
          data-testid="magellan-warnings"
        >
          <p className="font-semibold">⚠️ Fix these on the planner grid first</p>
          <ul className="mt-1 list-disc pl-5">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-6">
        <CurriculumPicker />
        <label className="mb-4 flex items-center gap-2">
          <span className="font-medium">3rd year starts</span>
          <select
            value={years.third}
            onChange={(e) => {
              const third = Number(e.target.value);
              moveYears(third, third + years.fourth - years.third);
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
        <YearStart
          label="4th year starts"
          testId="fourth-year"
          previous={years.third}
          value={years.fourth}
          onChange={(fourth) => moveYears(years.third, fourth)}
        />
        {extended && (
          <YearStart
            label="5th year starts"
            testId="fifth-year"
            previous={years.fourth}
            value={years.fifth ?? years.fourth + 1}
            onChange={(fifth) => setYears({ ...years, fifth })}
          />
        )}
      </div>
      {extended && (
        <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">
          Taking courses during PEY? Use “no gap” for that year. Check with your
          advisor if Magellan doesn’t list a session you need.
        </p>
      )}

      <dl className="flex flex-wrap gap-x-6 gap-y-2" data-testid="session-key">
        {studyTerms(coursesOnGrid).map((term) => {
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
        Same order as Magellan's Edit Profile page.
        Kernels are yellow{onlyMine ? "" : ", and underlined courses run in both terms"}.
        Courses in your XX row are left out.
      </p>
      <div className="sticky top-14 z-30 -mx-2 mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 bg-white px-2 py-2 dark:bg-gray-700 [&>[role=group]]:mb-0">
        <ViewToggle label="Courses to show" options={SHOW} value={show} onChange={setShow} />
        {!nothingPlanned && (
          <div className="flex items-center gap-3 text-sm" data-testid="entered-progress">
            <span aria-hidden className="h-2 w-40 overflow-hidden rounded-full bg-neutral2 dark:bg-gray-500">
              <span
                className="block h-full rounded-full bg-green2 transition-[width] duration-200"
                style={{ width: `${(done / toEnter.length) * 100}%` }}
              />
            </span>
            <span className="tabular-nums" aria-live="polite">
              {done === toEnter.length
                ? "🎉 All entered! Now Evaluate and Save Profile"
                : `${done} of ${toEnter.length} entered`}
            </span>
            {done > 0 && (
              <button type="button" onClick={() => setEntered({})} className={textLink}>
                Untick all
              </button>
            )}
          </div>
        )}
      </div>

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
                <div className="mt-1 grid sm:grid-cols-2 grid-cols-1 gap-x-4">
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
                <LabelledSession value={form.economics} code="ECE472" />
              ) : (
                <Session value={form.economics} code="ECE472" />
              )}
            </div>
          </Section>
        )}

        {(!onlyMine || form.capstone) && (
          <Section title="Capstone Course">
            {onlyMine && form.capstone ? (
              <div className="mt-2 flex items-center gap-2">
                <LabelledSession value={form.capstone.session} code={form.capstone.code} />
                <span className={`px-1 font-semibold ${CODE}`}>{form.capstone.code}Y1</span>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                {magellanCapstones.map(([code]) => {
                  const chosen = form.capstone?.code === code;
                  return (
                    <span key={code} className={chosen ? "font-semibold" : ""}>
                      <span aria-hidden>{chosen ? "◉" : "○"}</span> {code}Y1
                      {chosen && <span className="sr-only"> (selected)</span>}
                    </span>
                  );
                })}
                <Session value={form.capstone?.session} code={form.capstone?.code} />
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
    </EnteredContext.Provider>
  );
};

export default MagellanView;
