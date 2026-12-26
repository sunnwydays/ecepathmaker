import { FC, FormEvent, useState } from "react";
import { X } from "lucide-react";
import { buttonPrimary, buttonSecondary, iconButton, input, panel } from "../../styles/ui";
import { CourseList, CoursesOnGrid } from "../../types/types";
import { hasFifthYear } from "../../utils/emptyGrid";
import { importMagellan } from "../../utils/importMagellan";
import { yearsFor } from "../../utils/magellan";
import { useLayoutContext } from "../layout/Layout";

type Result = { placed: number; notes: string[]; undo: () => void } | "nothing" | null;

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

    const kind = hasFifthYear(imported.coursesOnGrid) ? "extended" : "usual";
    const before = {
      grid: { courses, coursesUsed, coursesOnGrid, dependencies },
      years: yearsFor(magellanYears, kind === "extended"),
      entered: magellanEntered,
    };
    setMagellanYears((prev) => ({ ...prev, [kind]: imported.years }));
    setMagellanEntered(imported.entered);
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
      className={`relative mb-6 p-4 pr-12 dark:text-gray-50 ${panel}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close import"
        className={`absolute right-2 top-2 ${iconButton}`}
      >
        <X className="size-4" />
      </button>
      {result && result !== "nothing" ? (
        <div role="status" className="text-sm">
          <div className="flex flex-wrap items-center gap-4">
            <p className="font-medium">
              Imported {result.placed} {result.placed === 1 ? "course" : "courses"} from Magellan.
            </p>
            <button type="button" onClick={result.undo} className={buttonSecondary}>
              Undo import
            </button>
          </div>
          {result.notes.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5" data-testid="import-notes">
              {result.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="magellan-text" className="text-sm">
            On Magellan, open <b className="font-semibold">View Profile</b>, select the whole page
            (Ctrl+A), copy it (Ctrl+C) and paste it here. It replaces the courses on your grid.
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
            <p role="status" className="text-sm text-comp3 dark:text-comp1">
              No courses found. Copy the whole View Profile page, including the Course List.
            </p>
          )}
        </form>
      )}
    </section>
  );
};

export default ImportMagellan;
