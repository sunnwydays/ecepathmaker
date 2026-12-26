import { FC, FormEvent, useState } from "react";
import { X } from "lucide-react";
import { buttonPrimary, buttonSecondary, iconButton, input, panel, textError } from "../../styles/ui";
import { CourseList, CoursesOnGrid } from "../../types/types";
import { hasFifthYear } from "../../utils/emptyGrid";
import { importMagellan } from "../../utils/importMagellan";
import { sessionLabel, SHOW_KEY, toSession, yearsFor } from "../../utils/magellan";
import { useLayoutContext } from "../layout/Layout";

type Result =
  | { placed: number; notes: string[]; undo: () => void }
  // Where third year was set to start, for a profile with nothing for the grid
  | { thirdStarts: string }
  | "nothing"
  | null;

/** Fills the grid from the text of Magellan's profile page */
const ImportMagellan: FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    courses,
    setCourses,
    coursesUsed,
    setCoursesUsed,
    coursesOnGrid,
    setCoursesOnGrid,
    dependencies,
    setDependencies,
    magellanYears,
    setMagellanYears,
    magellanEntered,
    setMagellanEntered,
  } = useLayoutContext();
  const [text, setText] = useState("");
  const [result, setResult] = useState<Result>(null);

  const load = (next: {
    courses: CourseList;
    coursesUsed: typeof coursesUsed;
    coursesOnGrid: CoursesOnGrid;
    dependencies: typeof dependencies;
  }) => {
    setCourses(next.courses);
    setCoursesUsed(next.coursesUsed);
    setCoursesOnGrid(next.coursesOnGrid);
    setDependencies(next.dependencies);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const imported = importMagellan(text, { courses, coursesOnGrid });
    if (!imported) {
      setResult("nothing");
      return;
    }
    if (imported.kind === "coreOnly") {
      setMagellanYears((prev) => ({ ...prev, usual: imported.years }));
      setText("");
      setResult({ thirdStarts: sessionLabel(toSession("3F", imported.years)) });
      return;
    }

    const kind = hasFifthYear(imported.coursesOnGrid) ? "extended" : "usual";
    const before = {
      grid: { courses, coursesUsed, coursesOnGrid, dependencies },
      years: yearsFor(magellanYears, kind === "extended"),
      entered: magellanEntered,
    };
    setMagellanYears((prev) => ({ ...prev, [kind]: imported.years }));
    setMagellanEntered(imported.entered);
    // So the Magellan view opens on what is left to do
    localStorage.removeItem(SHOW_KEY);
    load(imported);
    setText("");
    setResult({
      placed: imported.placed,
      notes: imported.warnings,
      undo: () => {
        setMagellanYears((prev) => ({ ...prev, [kind]: before.years }));
        setMagellanEntered(before.entered);
        load(before.grid);
        setResult(null);
      },
    });
  };

  return (
    <section
      aria-label="Import from Magellan"
      data-testid="import-magellan"
      className={`relative mb-4 p-4 pr-12 dark:text-gray-50 ${panel}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close import"
        className={`absolute right-2 top-2 ${iconButton}`}
      >
        <X className="size-4" />
      </button>
      {result && result !== "nothing" && "thirdStarts" in result ? (
        <div role="status" className="flex flex-col items-start gap-3 text-sm">
          <p>
            Your profile only has first- and second-year courses so far, so there is nothing to
            put on the grid yet. 3rd year is set to start in {result.thirdStarts}.
          </p>
          <button type="button" onClick={onClose} className={buttonPrimary}>
            Start planning
          </button>
        </div>
      ) : result && result !== "nothing" ? (
        <div role="status" className="text-sm">
          <p className="font-medium">
            Imported {result.placed} {result.placed === 1 ? "course" : "courses"} from Magellan.
          </p>
          {result.notes.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5" data-testid="import-notes">
              {result.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={onClose} className={buttonPrimary}>
              Done
            </button>
            <button type="button" onClick={result.undo} className={buttonSecondary}>
              Undo import
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="magellan-text" className="text-sm">
            On Magellan, open <b className="font-semibold">View Profile</b> and select the{" "}
            <b className="font-semibold">Course List</b>, or press Ctrl+A for the whole page. Copy
            it and paste it here. It replaces the courses on your grid.
          </label>
          <textarea
            id="magellan-text"
            rows={5}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setResult(null);
            }}
            placeholder="Paste your Magellan profile"
            className={`${input} w-full font-mono text-sm`}
          />
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <button
              type="submit"
              disabled={!text.trim()}
              className={`${buttonPrimary} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              Import
            </button>
            <span className="text-gray-600 dark:text-gray-300">
              Only the courses are kept. Your name and student number are not saved or sent anywhere.
            </span>
          </div>
          {result === "nothing" && (
            <p role="status" className={textError}>
              No courses found. Copy the Course List on the View Profile page, including the session numbers (like 20269).
            </p>
          )}
        </form>
      )}
    </section>
  );
};

export default ImportMagellan;
