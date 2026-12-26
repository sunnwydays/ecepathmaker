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
import { buttonPrimary, emptyState, fillGreen, panelEdge, textLink } from "../../styles/ui";
import {
  AreaCourse,
  BOXES,
  buildMagellanForm,
  Entered,
  magellanChanges,
  storeYears,
  plannedInArea,
  sessionLabel,
  SHOW_KEY,
  toSession,
  TypedCourse,
} from "../../utils/magellan";
import { findGridProblems } from "../../utils/gridProblems";
import PlanSettings from "../forms/PlanSettings";
import ViewToggle from "../forms/ViewToggle";
import { useNotify } from "../info/Notices";
import { useCurriculum, useFluidPage, useLayoutContext } from "../layout/Layout";
import { SLOTS, studyTerms } from "../../utils/emptyGrid";
import { useStudyYears } from "../../utils/useStudyYears";

const MAGELLAN_URL = "https://magellan.ece.toronto.edu";

const SHOW = [
  { id: "all", label: "All courses" },
  { id: "mine", label: "Only mine" },
  { id: "left", label: "Left to do" },
] as const;
type Show = (typeof SHOW)[number]["id"];

const EnteredContext = createContext<{
  entered: Entered;
  // The session Magellan still has, for courses planned in another one
  moved: Record<string, string>;
  toggle: (code: string, session: string) => void;
}>({ entered: {}, moved: {}, toggle: () => {} });

// H1 is a half course at St. George, which is what nearly every course is
const magellanCode = (code: string) =>
  /H\d$/.test(code) ? code : `${code}H1`;

const sessionBox =
  "inline-block w-[4.5rem] shrink-0 rounded border px-1 text-center text-sm tabular-nums";
const greenBox = `border-green4 font-semibold dark:border-green2 ${fillGreen}`;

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
            ? greenBox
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
          : `${greenBox} hover:brightness-90`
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

/** After a moved course's name: the session to change in Magellan */
const Was: FC<{ code?: string }> = ({ code }) => {
  const { moved } = useContext(EnteredContext);
  if (!code || !moved[code]) return null;
  return (
    <span className="ml-1 whitespace-nowrap text-xs font-normal text-gray-600 dark:text-gray-300">
      was {moved[code]}
    </span>
  );
};

/** A course that left the plan. The button marks it as taken off in Magellan. */
const TakeOffRow: FC<{
  code: string;
  session: string;
  name?: string;
  // Moved to the XX row, so it is still in the plan
  early: boolean;
  taken: boolean;
  onToggle: () => void;
}> = ({ code, session, name, early, taken, onToggle }) => (
  <li className="flex items-center gap-2 py-0.5">
    <button
      type="button"
      aria-pressed={taken}
      aria-label={`${code} taken off in Magellan`}
      title={`${sessionLabel(session)}. ${taken ? "Taken off: click to undo" : "Click once you have taken it off"}`}
      onClick={onToggle}
      className={`${sessionBox} flex items-center justify-center gap-1 font-semibold transition-colors ${
        taken
          ? "border-comp4 bg-comp1/30 text-comp4 dark:bg-transparent dark:text-comp1"
          : "border-comp4 bg-comp4 text-white hover:brightness-90"
      }`}
    >
      {taken && <Check aria-hidden size={14} strokeWidth={3} />}
      <span>{session}</span>
    </button>
    <span className="w-24 shrink-0 text-sm">{sessionLabel(session)}</span>
    <span className="px-1 leading-snug">
      <span className={`font-semibold ${CODE}`}>
        {magellanCapstones.some(([first]) => first === code) ? `${code}Y1` : magellanCode(code)}
      </span>
      {name && `: ${name}`}
      {early && (
        <span className="ml-1 text-xs text-gray-600 dark:text-gray-300">
          now before 3rd year in your plan, so pick that session instead
        </span>
      )}
    </span>
  </li>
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
              <Was code={code} />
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
          <Was code={code} />
        </span>
      </li>
    ))}
  </ul>
);

const TypedRows: FC<{
  courses: TypedCourse[];
  boxes: number;
  // Courses Magellan has no box for
  noBox: TypedCourse[];
  // Leaves out the boxes with nothing to type in
  onlyMine: boolean;
}> = ({ courses, boxes, noBox, onlyMine }) => {
  const notify = useNotify();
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
      notify({ message: "Could not copy. Select the code and copy it yourself" });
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
                <Was code={course.code} />
                {noBox.includes(course) && (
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
// everything that needs no input, and "Left to do" also what is ticked off.
const MagellanView: FC = () => {
  // It has to fit next to the real Magellan in half a window
  useFluidPage();
  const {
    courses,
    coursesUsed,
    coursesOnGrid,
    magellanEntered: entered,
    setMagellanEntered: setEntered,
  } = useLayoutContext();
  const curriculum = useCurriculum();

  const { years, extended } = useStudyYears();
  // Keeps the default years once shown, as they would move on in September.
  // Only on this device: they were not picked, so must not replace synced ones.
  useEffect(() => {
    storeYears({ [extended ? "extended" : "usual"]: years });
  }, [extended, years]);

  // What was picked before. Otherwise someone who has entered courses already
  // is here for the rest.
  const [show, setShow] = useState<Show>(() => {
    const stored = SHOW.find(({ id }) => id === localStorage.getItem(SHOW_KEY));
    return stored?.id ?? (Object.keys(entered).length ? "left" : "all");
  });
  const onlyMine = show !== "all";

  const notify = useNotify();
  // The courses ticked since the view was opened, each with what Magellan had
  // before (nothing for a new one), so a misclick can be undone. Their rows stay.
  const [touched, setTouched] = useState<Record<string, string | undefined>>({});

  const pickShow = (next: Show) => {
    if (next === show) return;
    localStorage.setItem(SHOW_KEY, next);
    setShow(next);
    setTouched({});
  };

  /** Ticks a session as entered, or takes the tick back */
  const toggle = (code: string, session: string) => {
    const { [code]: had, ...rest } = entered;
    if (had !== session) {
      setTouched((prev) => ({ ...prev, [code]: had }));
      setEntered({ ...rest, [code]: session });
      return;
    }
    const before = touched[code];
    setEntered(before && before !== session ? { ...rest, [code]: before } : rest);
  };

  /** The same for a course to take off */
  const toggleTakenOff = (code: string) => {
    const { [code]: had, ...rest } = entered;
    if (had) {
      setTouched((prev) => ({ ...prev, [code]: had }));
      setEntered(rest);
    } else {
      setEntered({ ...rest, [code]: touched[code]! });
    }
  };

  const untickAll = () => {
    const before = entered;
    setEntered({});
    setTouched({});
    notify({
      success: true,
      message: "Unticked everything",
      action: { label: "Undo", onClick: () => setEntered(before) },
    });
  };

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
        <PlanSettings toggles={false} />
        <p className={emptyState}>
          This only covers students admitted before Fall 2026 for now.
        </p>
      </div>
    );
  }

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
  const { moved, removed } = magellanChanges(toEnter, entered);
  // Rows to take off, with the ones already taken off in this visit
  const planned = new Set(toEnter.map(([code]) => code));
  const takeOff = [
    ...removed.map(([code, session]) => ({ code, session, taken: false })),
    ...Object.entries(touched).flatMap(([code, session]) =>
      session && !entered[code] && !planned.has(code) ? [{ code, session, taken: true }] : []
    ),
  ].sort((a, b) => a.code.localeCompare(b.code));
  const allEntered = done === toEnter.length && !removed.length;

  // "Left to do" drops what is ticked, but not what was ticked just now
  const shown = (code: string, session: string) =>
    show !== "left" || entered[code] !== session || code in touched;
  const sessions = Object.fromEntries(
    Object.entries(form.sessions).filter(([code, session]) => shown(code, session))
  );
  const economics =
    form.economics && shown("ECE472", form.economics) ? form.economics : undefined;
  const capstone =
    form.capstone && shown(form.capstone.code, form.capstone.session)
      ? form.capstone
      : undefined;
  const nothingLeft =
    show === "left" && !takeOff.length && !toEnter.some(([code, session]) => shown(code, session));

  return (
    <EnteredContext.Provider value={{ entered, moved, toggle }}>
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
      <PlanSettings toggles={false} />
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
      <div className="sticky top-14 z-30 -mx-2 mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 bg-white px-2 py-2 dark:bg-gray-700">
        <ViewToggle label="Courses to show" options={SHOW} value={show} onChange={pickShow} />
        {!nothingPlanned && (
          <div className="flex items-center gap-3 text-sm" data-testid="entered-progress">
            <span aria-hidden className="h-2 w-40 overflow-hidden rounded-full bg-neutral2 dark:bg-gray-500">
              <span
                className="block h-full rounded-full bg-green2 transition-[width] duration-200"
                style={{ width: `${(done / toEnter.length) * 100}%` }}
              />
            </span>
            <span className="tabular-nums" aria-live="polite">
              {allEntered
                ? "🎉 All entered! Now Evaluate and Save Profile"
                : `${done} of ${toEnter.length} entered${
                    removed.length ? `, ${removed.length} to take off` : ""
                  }`}
            </span>
            {done > 0 && (
              <button type="button" onClick={untickAll} className={textLink}>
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

        {!nothingPlanned && nothingLeft && (
          <p className={`${emptyState} mt-6`}>
            🎉 Magellan matches your plan. If you have not yet, press Evaluate and Save
            Profile there.
          </p>
        )}

        {!nothingPlanned && takeOff.length > 0 && (
          <Section title="Take off in Magellan">
            <p className="mt-2 text-sm">
              Still in Magellan, but not in your plan for these terms any more. Set it back to
              “Select”, or empty its box.
            </p>
            <ul className="mt-1">
              {takeOff.map((row) => (
                <TakeOffRow
                  key={row.code}
                  {...row}
                  name={courseName(row.code) ?? courses[row.code]?.name}
                  early={coursesUsed[row.code]?.startsWith("XX.") ?? false}
                  onToggle={() => toggleTakenOff(row.code)}
                />
              ))}
            </ul>
          </Section>
        )}

        {magellanAreas.map((area) => {
          const rows = plannedInArea(area, sessions);
          if (onlyMine && !rows.length) return null;
          return (
            <Section key={area.title} title={area.title}>
              {onlyMine ? (
                <PlannedRows courses={rows} />
              ) : (
                <div className="mt-1 grid sm:grid-cols-2 grid-cols-1 gap-x-4">
                  <Column area={area} term="F" sessions={sessions} />
                  <Column area={area} term="S" sessions={sessions} />
                </div>
              )}
            </Section>
          );
        })}

        {(!onlyMine || economics) && (
          <Section title="Engineering Economics (ECE472)">
            <div className="mt-2">
              {onlyMine && economics ? (
                <LabelledSession value={economics} code="ECE472" />
              ) : (
                <Session value={form.economics} code="ECE472" />
              )}
              {form.economics && <Was code="ECE472" />}
            </div>
          </Section>
        )}

        {(!onlyMine || capstone) && (
          <Section title="Capstone Course">
            {onlyMine && capstone ? (
              <div className="mt-2 flex items-center gap-2">
                <LabelledSession value={capstone.session} code={capstone.code} />
                <span className={`px-1 font-semibold ${CODE}`}>
                  {capstone.code}Y1
                  <Was code={capstone.code} />
                </span>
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
                <Was code={form.capstone?.code} />
              </div>
            )}
          </Section>
        )}

        {typedSections.map(({ title, id }) => {
          const rows = form[id].filter((c) => shown(c.code, c.session));
          if (onlyMine && !rows.length) return null;
          return (
            <Section key={id} title={title}>
              <TypedRows
                courses={rows}
                boxes={BOXES[id]}
                noBox={form[id].slice(BOXES[id])}
                onlyMine={onlyMine}
              />
            </Section>
          );
        })}
      </div>
    </div>
    </EnteredContext.Provider>
  );
};

export default MagellanView;
