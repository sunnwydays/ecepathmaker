import { FC, FormEvent, useState } from "react";
import Modal from "../ui/Modal";
import TextInput from "./TextInput";
import { useNotify } from "../info/Notices";
import { useLayoutContext } from "../layout/Layout";
import { useRestorePlan } from "../../utils/useRestorePlan";
import { LAYOUT_SLOTS, isFreeSlot, putLayout } from "../../utils/savedLayouts";
import { serializeLayout } from "../../utils/serializeLayout";
import { isValidString, parseString } from "../../utils/parseString";
import { clearExtra } from "../../utils/extraCourses";
import { buttonPrimary, buttonSecondary, eyebrow, input } from "../../styles/ui";

const NAME_LENGTH = 16;

const countText = (str: string) => {
  const count = Object.values(parseString(str).coursesOnGrid).filter(Boolean).length;
  return `${count} course${count === 1 ? "" : "s"}`;
};

/** The saved copies of the plan, and the plan as text */
const SavedPlans: FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const {
    courses,
    setCourses,
    coursesUsed,
    setCoursesUsed,
    coursesOnGrid,
    setCoursesOnGrid,
    setDependencies,
    savedLayouts,
    setSavedLayouts,
  } = useLayoutContext();
  const notify = useNotify();
  const restorePlan = useRestorePlan();

  const [name, setName] = useState("");
  const [text, setText] = useState("");
  // Only when the clipboard refused: then the user copies it by hand
  const [showText, setShowText] = useState(false);

  const save = (index: number) => {
    const existing = savedLayouts[index];
    const replacing = !isFreeSlot(existing);
    const layout = {
      name: name.trim() || (replacing ? existing.name : `Plan ${index + 1}`),
      str: serializeLayout(coursesOnGrid, courses),
    };
    setSavedLayouts(putLayout(savedLayouts, index, layout));
    setName("");
    notify({
      success: true,
      message: `Saved as “${layout.name}”`,
      ...(replacing && {
        action: { label: "Undo", onClick: () => setSavedLayouts(savedLayouts) },
      }),
    });
  };

  const load = (str: string) => {
    const result = parseString(str);

    setCoursesOnGrid(result.coursesOnGrid);
    // A course that is not on the loaded grid must not keep its extra flag
    setCourses({
      ...clearExtra(courses, Object.keys(courses)),
      ...result.courses,
    });
    const unused = Object.fromEntries(Object.keys(coursesUsed).map((code) => [code, "" as const]));
    setCoursesUsed({ ...unused, ...result.coursesUsed });
    setDependencies(result.dependencies);

    notify({ success: true, message: "Plan loaded", action: { label: "Undo", onClick: restorePlan } });
    setText("");
    onClose();
  };

  const handleLoadText = (e: FormEvent) => {
    e.preventDefault();
    if (!isValidString(text)) {
      notify({ message: "That is not a plan from Pathmaker" });
      return;
    }
    load(text);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(serializeLayout(coursesOnGrid, courses));
      setShowText(false);
      notify({ success: true, message: "Plan copied" });
    } catch {
      setShowText(true);
    }
  };

  return (
    <Modal open={open} title="Saved plans" onClose={onClose}>
      <p className="mb-4 text-sm">
        Your grid already saves itself in this browser, and in your account when you sign in. Keep
        up to {LAYOUT_SLOTS} copies here to compare plans.
      </p>

      <label className="mb-3 block text-sm">
        Name for the next copy (optional)
        <TextInput
          name="plan-name"
          value={name}
          placeholder="Plan name"
          onChange={(e) => {
            if (e.target.value.length <= NAME_LENGTH) setName(e.target.value);
          }}
        />
      </label>

      <ul className="space-y-2">
        {Array.from({ length: LAYOUT_SLOTS }, (_, i) => {
          const layout = savedLayouts[i];
          const filled = !isFreeSlot(layout);
          return (
            <li key={i} className="flex items-center gap-2">
              <span className="w-4 text-sm font-medium">{i + 1}</span>
              <div className="min-w-0 flex-1">
                {filled ? (
                  <>
                    <p className="truncate">{layout.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-300">{countText(layout.str)}</p>
                  </>
                ) : (
                  <p className="text-gray-500 dark:text-gray-400">Empty</p>
                )}
              </div>
              {filled && (
                <button
                  type="button"
                  className={buttonSecondary}
                  data-testid={`load-slot-${i + 1}`}
                  onClick={() => load(layout.str)}
                >
                  Load
                </button>
              )}
              <button
                type="button"
                className={`w-28 ${buttonSecondary}`}
                data-testid={`save-slot-${i + 1}`}
                onClick={() => save(i)}
              >
                {filled ? "Replace" : "Save here"}
              </button>
            </li>
          );
        })}
      </ul>

      <h3 className={`mt-6 mb-1 ${eyebrow}`}>Share or back up</h3>
      <p className="mb-3 text-sm">
        Copy your plan as text to send it to a friend or keep it, and paste one here to load it.
      </p>
      <button type="button" className={buttonSecondary} onClick={copy}>
        Copy my plan
      </button>
      {showText && (
        <textarea
          readOnly
          autoFocus
          aria-label="Your plan as text"
          className={`mt-2 w-full break-all text-sm ${input}`}
          rows={4}
          value={serializeLayout(coursesOnGrid, courses)}
          onFocus={(e) => e.target.select()}
        />
      )}
      <form onSubmit={handleLoadText} className="mt-3 flex gap-2">
        <div className="min-w-0 flex-1">
          <TextInput
            name="plan-text"
            value={text}
            placeholder="Paste a plan"
            onChange={(e) => setText(e.target.value)}
            testId="string-input"
          />
        </div>
        <button
          type="submit"
          className={`${buttonPrimary} disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100 disabled:active:scale-100`}
          data-testid="load-layout"
          disabled={!text.trim()}
        >
          Load
        </button>
      </form>
    </Modal>
  );
};

export default SavedPlans;
