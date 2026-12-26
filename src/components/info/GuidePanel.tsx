import { FC, ReactNode } from "react";
import { X } from "lucide-react";
import { iconButton, panelEdge } from "../../styles/ui";

interface GuidePanelProps {
  label: string;
  testId: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

/** The green box above the grid that helps someone get going */
const GuidePanel: FC<GuidePanelProps> = ({ label, testId, closeLabel, onClose, children }) => (
  <section
    aria-label={label}
    data-testid={testId}
    className={`relative mb-6 bg-green1 bg-opacity-25 p-4 pr-12 dark:bg-green4 dark:bg-opacity-40 dark:text-gray-50 ${panelEdge}`}
  >
    <button
      type="button"
      onClick={onClose}
      aria-label={closeLabel}
      className={`absolute right-2 top-2 ${iconButton}`}
    >
      <X className="size-4" />
    </button>
    {children}
  </section>
);

export default GuidePanel;
