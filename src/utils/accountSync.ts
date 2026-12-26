// The decisions of the account sync, kept free of React and Firebase
import { UniqueIdentifier } from "@dnd-kit/core";
import mockCourses from "../data/mockCourses";
import { getCurriculum } from "../requirements/curricula";
import { CourseList, CoursesOnGrid, CoursesUsed, savedLayout } from "../types/types";
import { applyCourseUpdates, refreshDependencies } from "./applyCourseUpdates";
import { restoreGrid, usedFromGrid } from "./emptyGrid";
import { Entered, SavedYears } from "./magellan";
import { isFreeSlot, LAYOUT_SLOTS, putLayout } from "./savedLayouts";
import { serializeLayout } from "./serializeLayout";

/** Everything the account keeps, as the app holds it */
export interface Plan {
  courses: CourseList;
  coursesUsed: CoursesUsed;
  coursesVersion: number;
  coursesOnGrid: CoursesOnGrid;
  dependencies: Map<UniqueIdentifier, Set<UniqueIdentifier>>;
  savedLayouts: savedLayout[];
  curriculumId: string;
  showSixth: boolean;
  magellanYears: SavedYears;
  magellanEntered: Entered;
}

/** What is in the account. Any field can be missing. */
export interface Account extends Partial<Plan> {
  theme?: string;
  updatedAt: number; // 0 when the document has none
}

/** What this device knows about the account. localStorage key "accountSync". */
export interface SyncRecord {
  uid: string;
  seen: number; // the account's updatedAt that this device last matched
  changedAt: number | null; // a change here that the account does not have yet
}

export type Decision = "same" | "upload" | "download" | "ask";

/** A complete plan from the account, taking `mine` for missing fields */
export const toPlan = (account: Account, mine: Plan): Plan => {
  const coursesOnGrid = account.coursesOnGrid
    ? restoreGrid(account.coursesOnGrid)
    : mine.coursesOnGrid;
  // Remote courses go through any course list updates they have not received
  const updated = account.courses
    ? applyCourseUpdates({
        courses: account.courses,
        coursesUsed: usedFromGrid(account.courses, coursesOnGrid),
        version: account.coursesVersion ?? 0,
      })
    : { courses: mine.courses, version: mine.coursesVersion, upserted: [] };
  const coursesUsed = usedFromGrid(updated.courses, coursesOnGrid);

  return {
    courses: updated.courses,
    coursesUsed,
    coursesVersion: updated.version,
    coursesOnGrid,
    dependencies: refreshDependencies(
      updated.upserted,
      updated.courses,
      coursesUsed,
      account.dependencies ?? mine.dependencies
    ),
    savedLayouts: account.savedLayouts ?? mine.savedLayouts,
    curriculumId: account.curriculumId
      ? getCurriculum(account.curriculumId).id
      : mine.curriculumId,
    showSixth: account.showSixth ?? mine.showSixth,
    magellanYears: account.magellanYears ?? mine.magellanYears,
    magellanEntered: account.magellanEntered ?? mine.magellanEntered,
  };
};

/** The courses on a grid */
export const gridCodes = (grid?: CoursesOnGrid): string[] =>
  Object.values(grid ?? {}).filter(Boolean);

const sameSlots = (a: CoursesOnGrid, b: CoursesOnGrid) =>
  Object.keys({ ...a, ...b }).every((key) => {
    const slot = key as keyof CoursesOnGrid;
    return (a[slot] ?? "") === (b[slot] ?? "");
  });

/**
 * Whether one side is only an older copy of the other: this device has met the
 * account, and only one of the two changed since. Combining those would bring
 * deleted things back.
 */
export const onlyOlderCopy = (
  account: Account,
  record: SyncRecord | null,
  uid: string
) =>
  record?.uid === uid &&
  (record.seen === account.updatedAt || record.changedAt === null);

/** What to do with this device's plan and the account's */
export const decide = (
  mine: Plan,
  account: Account | null,
  record: SyncRecord | null,
  uid: string
): Decision => {
  if (!account) return "upload";
  if (record && onlyOlderCopy(account, record, uid)) {
    if (record.seen !== account.updatedAt) return "download";
    return record.changedAt === null ? "same" : "upload";
  }
  const mineFilled = gridCodes(mine.coursesOnGrid).length > 0;
  if (!gridCodes(account.coursesOnGrid).length) return mineFilled ? "upload" : "download";
  if (!mineFilled) return "download";
  return sameSlots(mine.coursesOnGrid, account.coursesOnGrid!) ? "download" : "ask";
};

const freeSlot = (layouts: savedLayout[]) =>
  Array.from({ length: LAYOUT_SLOTS }, (_, i) => i).find((i) => isFreeSlot(layouts[i]));

const asLayout = (plan: Plan) => serializeLayout(plan.coursesOnGrid, plan.courses);

const hasLayout = (layouts: savedLayout[], str: string) =>
  layouts.some((layout) => !isFreeSlot(layout) && layout.str === str);

/** Whether the other plan can be kept among the saved plans of `keep` */
export const hasRoom = (keep: Plan, other: Plan) =>
  hasLayout(keep.savedLayouts, asLayout(other)) || freeSlot(keep.savedLayouts) !== undefined;

/**
 * `keep` with what would be lost with the other plan: with `name`, that plan as
 * a saved one; its other saved plans; its custom courses. Returns `keep`
 * itself when nothing was added.
 */
export const combine = (keep: Plan, other: Plan, name?: string): Plan => {
  let savedLayouts = keep.savedLayouts;
  const add = (layout: savedLayout) => {
    const free = freeSlot(savedLayouts);
    if (free === undefined || hasLayout(savedLayouts, layout.str)) return;
    savedLayouts = putLayout(savedLayouts, free, layout);
  };
  if (name) add({ name, str: asLayout(other) });
  other.savedLayouts.filter((layout) => !isFreeSlot(layout)).forEach(add);

  const custom = Object.keys(other.courses).filter(
    (code) => !(code in mockCourses) && !(code in keep.courses)
  );
  if (savedLayouts === keep.savedLayouts && !custom.length) return keep;

  const courses = { ...keep.courses };
  const coursesUsed = { ...keep.coursesUsed };
  custom.forEach((code) => {
    courses[code] = other.courses[code];
    coursesUsed[code] = "";
  });
  return { ...keep, courses, coursesUsed, savedLayouts };
};
