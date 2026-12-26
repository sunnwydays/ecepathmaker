import { FC } from "react";
import { buttonSecondary, panelEdge, textError } from "../styles/ui";
import { gridCodes, hasRoom, Plan } from "../utils/accountSync";
import Modal from "./ui/Modal";

interface PlanConflictProps {
  mine: Plan;
  theirs: Plan;
  changedAt: number | null;
  account: { updatedAt: number };
  onPick: (side: "device" | "account") => void;
}

const when = (time: number) =>
  new Date(time).toLocaleString("en-CA", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });

const listed = (codes: string[]) =>
  codes.slice(0, 4).join(", ") + (codes.length > 4 ? ` and ${codes.length - 4} more` : "");

/** Asks which of two plans to keep. It cannot be closed without an answer. */
const PlanConflict: FC<PlanConflictProps> = ({ mine, theirs, changedAt, account, onPick }) => {
  const onlyIn = (a: Plan, b: Plan) =>
    gridCodes(a.coursesOnGrid).filter((code) => !gridCodes(b.coursesOnGrid).includes(code));
  const onlyMine = onlyIn(mine, theirs);
  const onlyTheirs = onlyIn(theirs, mine);
  const sameCourses = !onlyMine.length && !onlyTheirs.length;

  const side = (
    id: "device" | "account",
    title: string,
    button: string,
    plan: Plan,
    other: Plan,
    time: string | null,
    only: string[]
  ) => {
    const count = gridCodes(plan.coursesOnGrid).length;
    return (
      <section data-testid={`conflict-${id}`} className={`flex flex-col gap-1 p-4 ${panelEdge}`}>
        <h3 className="font-semibold">{title}</h3>
        <p>{count === 1 ? "1 course" : `${count} courses`}</p>
        {time && <p className="text-sm">{time}</p>}
        {sameCourses && <p className="text-sm">Same courses, other terms</p>}
        {only.length > 0 && <p className="text-sm">Only here: {listed(only)}</p>}
        {!hasRoom(plan, other) && (
          <p className={textError}>The other plan will be gone: your 4 saved plans are in use.</p>
        )}
        <button type="button" onClick={() => onPick(id)} className={`mt-auto ${buttonSecondary}`}>
          {button}
        </button>
      </section>
    );
  };

  return (
    <Modal open title="Which plan do you want to keep?">
      <p className="mb-4">
        The plan on this device is not the one in your account. The one you do not pick goes to
        Saved plans, so you can still get it back.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {side("device", "On this device", "Keep this device's plan", mine, theirs,
          changedAt ? `Changed ${when(changedAt)}` : null, onlyMine)}
        {side("account", "In your account", "Use my account's plan", theirs, mine,
          account.updatedAt ? `Saved ${when(account.updatedAt)}` : null, onlyTheirs)}
      </div>
    </Modal>
  );
};

export default PlanConflict;
