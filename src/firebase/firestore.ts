import { doc, setDoc, getDoc } from "firebase/firestore";
import { db } from "./firebase";
import { CourseCardPropsWithoutCode, CourseList, CoursesOnGrid, CoursesUsed, savedLayout } from "../types/types"
import { UniqueIdentifier } from "@dnd-kit/core";
import { Entered, SavedYears } from "../utils/magellan";

// ========== HELPERS ==========

// Save generic data for a user (merge keeps other fields intact)
async function saveUserData(uid: string, key: string, value: unknown) {
  await setDoc(
    doc(db, "users", uid),
    { [key]: value },
    { merge: true }
  );
}

// Replaces the whole value: a merge would keep the keys that were removed
async function replaceUserData(uid: string, key: string, value: unknown) {
  await setDoc(doc(db, "users", uid), { [key]: value }, { mergeFields: [key] });
}

async function loadUserData<T>(uid: string, key: string, fallback: T): Promise<T> {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return (snap.data()[key] as T) ?? fallback;
  }
  return fallback;
}

// ========== SERIALIZE FOR FIRESTORE ==========

// Encode preq/coreq so nested arrays become strings (Firestore-safe)
function encodeCourseRequirements(req?: (string | string[])[]): string[] {
  if (!req) return [];
  return req.map(r => Array.isArray(r) ? JSON.stringify(r) : r);
}

// Decode preq/coreq from Firestore and restore nested arrays
function decodeCourseRequirements(req?: string[]): (string | string[])[] {
  if (!req) return [];
  return req.map(r => {
    try {
      const parsed = JSON.parse(r);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Not a JSON string, leave as-is
    }
    return r;
  });
}

// Serialize CourseList for Firestore
function serializeCourses(courses: CourseList) {
  const serialized: Record<string, CourseCardPropsWithoutCode> = {};
  for (const [code, course] of Object.entries(courses)) {
    serialized[code] = {
      ...course,
      preq: encodeCourseRequirements(course.preq),
      coreq: encodeCourseRequirements(course.coreq),
    };
  }
  return serialized;
}

type SerializedCourseCard = Omit<CourseCardPropsWithoutCode, "preq" | "coreq"> & {
  preq?: string[];
  coreq?: string[];
};

type SerializedCourseList = Record<string, SerializedCourseCard>;

function deserializeCourses(data: SerializedCourseList): CourseList {
  const courses: CourseList = {};
  for (const [code, course] of Object.entries(data)) {
    courses[code] = {
      ...course,
      preq: decodeCourseRequirements(course.preq),
      coreq: decodeCourseRequirements(course.coreq),
    };
  }
  return courses;
}

function serializeDependencies(
  data: Map<UniqueIdentifier, Set<UniqueIdentifier>>
): Record<UniqueIdentifier, UniqueIdentifier[]> {
  return Object.fromEntries(
    Array.from(data.entries(), ([key, set]) => [key, Array.from(set.values())])
  );
}

function deserializeDependencies(
  data: Record<UniqueIdentifier, UniqueIdentifier[]>
): Map<UniqueIdentifier, Set<UniqueIdentifier>> {
  return new Map(
    Object.entries(data).map(([key, arr]) => [key, new Set(arr)])
  );
}

// ========== DATA SAVE AND LOAD ==========

export async function saveCourses(uid: string, courses: CourseList) {
  return saveUserData(uid, "courses", serializeCourses(courses));
}
export async function loadCourses(uid: string): Promise<CourseList> {
  const raw = await loadUserData<Record<string, SerializedCourseCard>>(uid, "courses", {});
  return deserializeCourses(raw);
}

export async function saveCoursesUsed(uid: string, coursesUsed: CoursesUsed) {
  return saveUserData(uid, "coursesUsed", coursesUsed);
}
export async function loadCoursesUsed(uid: string) {
  return loadUserData<CoursesUsed>(uid, "coursesUsed", {});
}

export async function saveCoursesOnGrid(uid: string, grid: CoursesOnGrid) {
  // Replace the whole grid so removing Year 5 also removes its saved slots.
  return replaceUserData(uid, "coursesOnGrid", grid);
}
export async function loadCoursesOnGrid(uid: string) {
  return loadUserData<CoursesOnGrid>(uid, "coursesOnGrid", {} as CoursesOnGrid);
}

export async function saveDependencies(
  uid: string,
  deps: Map<UniqueIdentifier, Set<UniqueIdentifier>>
) {
  return saveUserData(uid, "dependencies", serializeDependencies(deps));
}
export async function loadDependencies(uid: string) {
  const raw = await loadUserData(uid, "dependencies", {});
  return deserializeDependencies(raw);
}

export async function saveLayouts(uid: string, layouts: savedLayout[]) {
  return saveUserData(uid, "savedLayouts", layouts);
}
export async function loadLayouts(uid: string) {
  return loadUserData<savedLayout[]>(uid, "savedLayouts", []);
}

export async function saveTheme(uid: string, theme: string) {
  return saveUserData(uid, "theme", theme);
}
export async function loadTheme(uid: string) {
  return loadUserData(uid, "theme", "");
}

export async function saveCurriculum(uid: string, curriculumId: string) {
  return saveUserData(uid, "curriculum", curriculumId);
}
export async function loadCurriculum(uid: string) {
  return loadUserData(uid, "curriculum", "");
}

export async function saveShowSixth(uid: string, showSixth: boolean) {
  return saveUserData(uid, "showSixth", showSixth);
}
export async function loadShowSixth(uid: string) {
  return loadUserData<boolean>(uid, "showSixth", false);
}

export async function saveCoursesVersion(uid: string, version: number) {
  return saveUserData(uid, "coursesVersion", version);
}
export async function loadCoursesVersion(uid: string) {
  return loadUserData<number>(uid, "coursesVersion", 0);
}

export async function saveMagellanYears(uid: string, { usual, extended }: SavedYears) {
  // Firestore rejects undefined
  return replaceUserData(uid, "magellanYears", {
    ...(usual && { usual }),
    ...(extended && { extended }),
  });
}
export async function loadMagellanYears(uid: string) {
  return loadUserData<SavedYears | null>(uid, "magellanYears", null);
}

export async function saveMagellanEntered(uid: string, entered: Entered) {
  return replaceUserData(uid, "magellanEntered", entered);
}
export async function loadMagellanEntered(uid: string) {
  return loadUserData<Entered | null>(uid, "magellanEntered", null);
}
