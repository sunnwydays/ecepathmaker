import { FC } from "react";
import { emptyState, textLink } from "../../styles/ui";

interface NoCoursesProps {
  onReset: () => void;
  // Adds the course that was searched for
  onAdd?: () => void;
}

// "Nothing matches the filter", with a way out
const NoCourses: FC<NoCoursesProps> = ({ onReset, onAdd }) => (
  <div className={`w-full select-none dark:text-gray-50 ${emptyState}`}>
    <p>No courses match the current filter</p>
    <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
      <button type="button" onClick={onReset} className={textLink}>
        Reset filters
      </button>
      {onAdd && (
        <button type="button" onClick={onAdd} className={textLink}>
          Add it as a custom course
        </button>
      )}
    </p>
  </div>
);

export default NoCourses;
