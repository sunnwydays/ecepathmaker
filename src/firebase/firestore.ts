import { doc, setDoc, getDoc } from "firebase/firestore";
import { db } from "./firebase";
import { CourseCardPropsWithoutCode, CourseList } from "../types/types"
import { UniqueIdentifier } from "@dnd-kit/core";
import type { Account, Plan } from "../utils/accountSync";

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

/** The whole user document, or null when there is none */
export async function loadAccount(uid: string): Promise<Account | null> {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  const { curriculum, courses, dependencies, updatedAt, ...rest } = snap.data();
  return {
    ...rest,
    ...(curriculum && { curriculumId: curriculum }),
    ...(courses && Object.keys(courses).length && { courses: deserializeCourses(courses) }),
    ...(dependencies && { dependencies: deserializeDependencies(dependencies) }),
    updatedAt: updatedAt ?? 0,
  };
}

/** Writes the given fields. Each is replaced as a whole: a merge would bring deleted courses back. */
export async function saveAccount(uid: string, changes: Partial<Plan>, updatedAt: number) {
  const { curriculumId, courses, dependencies, ...rest } = changes;
  // Firestore rejects undefined, which the course form produces. JSON drops it.
  const data = JSON.parse(JSON.stringify({
    ...rest,
    curriculum: curriculumId,
    courses: courses && serializeCourses(courses),
    dependencies: dependencies && serializeDependencies(dependencies),
    updatedAt,
  }));
  await setDoc(doc(db, "users", uid), data, { mergeFields: Object.keys(data) });
}

export async function saveTheme(uid: string, theme: string) {
  await setDoc(doc(db, "users", uid), { theme }, { merge: true });
}
