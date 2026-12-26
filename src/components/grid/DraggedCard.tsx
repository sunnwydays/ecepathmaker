import { useDndContext } from "@dnd-kit/core";
import { FC } from "react";
import { GridPosition } from "../../types/types";
import { fillRed } from "../../styles/ui";
import { getYearTerm } from "../../utils/getYearTerm";
import { explainTerm } from "../../utils/gridProblems";
import { useLayoutContext } from "../layout/Layout";
import MakerCard from "./MakerCard";

/** The copy that follows the pointer. It says what letting go here would do. */
const DraggedCard: FC<{ code: string }> = ({ code }) => {
  const { courses, coursesUsed, coursesOnGrid } = useLayoutContext();
  const { over } = useDndContext();
  const refusal =
    over &&
    explainTerm(code, getYearTerm(over.id as GridPosition), { courses, coursesUsed, coursesOnGrid });
  const leaving = !over && coursesUsed[code];

  return (
    <div className="relative">
      <MakerCard overlay id={code} code={code} {...courses[code]} />
      {(refusal || leaving) && (
        <p
          className={`absolute left-1/2 top-full mt-3 w-max max-w-52 -translate-x-1/2 rounded-md px-3 py-1.5 text-center text-xs font-medium shadow-md ${
            refusal ? fillRed : "bg-gray-700 text-white dark:bg-gray-200 dark:text-gray-900"
          }`}
        >
          {refusal || "Let go to take it off the grid"}
        </p>
      )}
    </div>
  );
};

export default DraggedCard;
