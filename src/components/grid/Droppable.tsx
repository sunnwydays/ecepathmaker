import { useDroppable } from "@dnd-kit/core";
import { FC, ReactNode } from "react";
import { cellSize } from "./cellSize";

interface DroppableProps {
  children: ReactNode;
  id: string;
  fits?: boolean; // whether the card being dragged can go here
  picked?: boolean; // the empty slot the course list is showing courses for
  compact?: boolean; // smaller cell while the sixth column is visible
  sixth?: boolean; // a cell of the sixth column, tinted differently
}

const Droppable: FC<DroppableProps> = ({ children, id, fits, picked, compact, sixth }) => {
  const { isOver, setNodeRef } = useDroppable({ id });
  const { size, hover } = cellSize(compact);
  const idle = sixth ? "bg-neutral2 dark:bg-gray-500" : "bg-neutral1 dark:bg-gray-600";

  // While dragging, the terms that work light up and the others fade
  let look = `${size} ${idle}`;
  if (fits) {
    look = isOver
      ? `${hover} bg-green1 dark:bg-green3 ring-2 ring-green3 dark:ring-green1`
      : `${size} bg-green1/50 dark:bg-green4/70 ring-2 ring-green2/70`;
  } else if (fits === false) {
    look = isOver ? `${size} bg-comp3/50` : `${size} ${idle} opacity-40`;
  } else if (picked) {
    look = `${size} bg-green1/40 dark:bg-green4/60 ring-2 ring-green4 dark:ring-green2`;
  }

  return (
    <div className={`relative ${size} flex items-center justify-center`}>
      <div
        ref={setNodeRef}
        className={`absolute flex items-center justify-center rounded-md transition-[background-color,box-shadow,opacity,width,height] ${look}`}
      >
        {children}
      </div>
    </div>
  );
};
// Nested divs prevent the droppables from blocking the draggable when dragging

export default Droppable;
