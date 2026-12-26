import { FC, RefObject } from "react";
import { Bookmark, Camera, CircleHelp, Eraser } from "lucide-react";
import { toPng } from "html-to-image";
import { iconButton } from "../../styles/ui";
import { CoursesUsed } from "../../types/types";
import { emptyGrid, hasFifthYear, withFifthYear } from "../../utils/emptyGrid";
import { clearExtra } from "../../utils/extraCourses";
import { useRestorePlan } from "../../utils/useRestorePlan";
import { useNotify } from "../info/Notices";
import { useLayoutContext } from "../layout/Layout";

interface PlanActionsProps {
  // What the screenshot is of
  gridRef: RefObject<HTMLDivElement>;
  onSavedPlans: () => void;
  showsHelp: boolean;
  onHelp: () => void;
}

const action = `gap-2 text-sm dark:text-gray-50 ${iconButton}`;

/** What can be done with the whole plan */
const PlanActions: FC<PlanActionsProps> = ({ gridRef, onSavedPlans, showsHelp, onHelp }) => {
  const { courses, setCourses, setCoursesUsed, coursesOnGrid, setCoursesOnGrid } =
    useLayoutContext();
  const notify = useNotify();
  const restorePlan = useRestorePlan();
  const isEmpty = Object.values(coursesOnGrid).every((code) => !code);

  const takeScreenshot = async () => {
    if (!gridRef.current) return;
    try {
      const link = document.createElement("a");
      link.href = await toPng(gridRef.current, { cacheBust: true });
      link.download = "pathmaker.png";
      link.click();
    } catch (error) {
      console.error("Could not take the screenshot", error);
      notify({ message: "Could not take the screenshot" });
    }
  };

  const clearGrid = () => {
    setCoursesUsed(Object.fromEntries(Object.keys(courses).map((code) => [code, ""])) as CoursesUsed);
    setCoursesOnGrid(hasFifthYear(coursesOnGrid) ? withFifthYear(emptyGrid) : emptyGrid);
    setCourses((prev) => clearExtra(prev, Object.keys(prev)));
    notify({
      success: true,
      message: "Grid cleared",
      action: { label: "Undo", onClick: restorePlan },
    });
  };

  return (
    <div className="flex flex-wrap items-center">
      <button type="button" onClick={onSavedPlans} className={action}>
        <Bookmark aria-hidden className="size-4" />
        Saved plans
      </button>
      <button type="button" onClick={takeScreenshot} className={action}>
        <Camera aria-hidden className="size-4" />
        Screenshot
      </button>
      <button
        type="button"
        onClick={clearGrid}
        disabled={isEmpty}
        data-testid="clear-grid"
        className={`${action} disabled:pointer-events-none disabled:opacity-50`}
      >
        <Eraser aria-hidden className="size-4" />
        Clear
      </button>
      <button type="button" aria-expanded={showsHelp} onClick={onHelp} className={action}>
        <CircleHelp aria-hidden className="size-4" />
        How it works
      </button>
    </div>
  );
};

export default PlanActions;
