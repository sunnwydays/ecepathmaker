import { FC, KeyboardEvent, ReactNode, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { iconButton, panel } from "../../styles/ui";

interface ModalProps {
  open: boolean;
  title: string;
  /** Leave it out when the user has to choose: then there is no way around the buttons inside */
  onClose?: () => void;
  children: ReactNode;
}

const FOCUSABLE = "a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex='0']";

/** A pop-up over the page. The content stays mounted while it is closed. */
const Modal: FC<ModalProps> = ({ open, title, onClose, children }) => {
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // Focus moves in, and goes back to the button that opened it
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    box.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [open]);

  // Escape closes even when focus left an unmounted control inside the modal
  useEffect(() => {
    if (!open || !onClose) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Tab" || !box.current) return;
    // Tab goes around inside
    const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (item) => item.offsetParent
    );
    const last = items[items.length - 1];
    const leaving = e.shiftKey
      ? [items[0], box.current].includes(document.activeElement as HTMLDivElement)
      : document.activeElement === last;
    if (!leaving) return;
    e.preventDefault();
    (e.shiftKey ? last : items[0])?.focus();
  };

  return createPortal(
    <div
      className={`${
        open ? "flex animate-in fade-in duration-150" : "hidden"
      } fixed inset-0 z-[45] items-start justify-center overflow-y-auto bg-black/40 p-4 py-12`}
      onKeyDown={handleKeyDown}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative w-full max-w-xl p-6 shadow-lg focus:outline-none dark:text-gray-50 ${panel}`}
      >
        <h2 id={titleId} className="mb-4 pr-8 text-xl font-semibold">
          {title}
        </h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`absolute right-3 top-3 ${iconButton}`}
          >
            <X className="size-5" />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
};

export default Modal;
