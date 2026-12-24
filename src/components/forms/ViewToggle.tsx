import { navPill, navPillActive, navPillIdle } from "../../styles/ui";

interface ViewToggleProps<T extends string> {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}

/** A row of buttons where exactly one is on */
const ViewToggle = <T extends string>({
  label,
  options,
  value,
  onChange,
}: ViewToggleProps<T>) => (
  <div
    role="group"
    aria-label={label}
    className="mb-6 inline-flex gap-1 rounded-xl border border-neutral2 p-1 dark:border-gray-500 dark:text-gray-50"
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
