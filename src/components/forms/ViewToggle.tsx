import { navPill, navPillActive, navPillIdle } from "../../styles/ui";

interface ViewToggleProps<T extends string> {
  label: string;
  options: readonly { id: T; label: string }[];
  // null when nothing is picked yet
  value: T | null;
  onChange: (id: T) => void;
  className?: string;
}

/** A row of buttons where exactly one is on */
const ViewToggle = <T extends string>({
  label,
  options,
  value,
  onChange,
  className = "mb-6",
}: ViewToggleProps<T>) => (
  <div
    role="group"
    aria-label={label}
    className={`inline-flex gap-1 rounded-xl border border-neutral2 p-1 dark:border-gray-500 dark:text-gray-50 ${className}`}
  >
    {options.map((option) => (
      <button
        key={option.id}
        type="button"
        aria-pressed={value === option.id}
        onClick={() => onChange(option.id)}
        className={`${navPill} ${value === option.id ? navPillActive : navPillIdle}`}
      >
        {option.label}
      </button>
    ))}
  </div>
);

export default ViewToggle;
