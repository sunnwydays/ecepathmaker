import { UniqueIdentifier } from "@dnd-kit/core";
import { User } from "firebase/auth";
import type { Entered, SavedYears } from "../utils/magellan";

interface CourseIdentifier {
    code: string;
    name: string;
    preq?: (string | string[])[];
    coreq?: (string | string[])[];
    color?: string;
    streams?: number[];
    kernel?: boolean;
    group?: string; // 2026 curricula group id (A, B or C)
};

interface ValidTermAvailability {
    onlyF?: boolean;
    onlyS?: boolean;
};

interface ValidCourseTypeFlags {
    isCS?: boolean;
    isHSS?: boolean;
    isArtSci?: boolean;
    isSciMath?: boolean;
    isExtra?: boolean; // extra course: on the grid but not for degree credit
};

export type CourseCardProps = 
    CourseIdentifier & 
    ValidTermAvailability &
    ValidCourseTypeFlags;

export interface DraggableCardProps extends CourseCardProps {
    id: string;
};

export interface MakerCardProps extends DraggableCardProps {
    valid: boolean;
    // Only for cards on the grid: switches the extra (EXT) flag
    onToggleExtra?: () => void;
    // Puts the card on the grid, or takes it off, without dragging
    onAdd?: () => void;
    onRemove?: () => void;
    // Why the course cannot be taken in the term it is in
    problem?: string;
    // Smaller card for a grid cell while the sixth column is visible
    compact?: boolean;
    // The copy that follows the pointer while dragging
    overlay?: boolean;
    // The user just dropped this card here: it fades in
    landed?: boolean;
    setCustomInfo: React.Dispatch<React.SetStateAction<CourseCardProps>>;
    setPreqString: React.Dispatch<React.SetStateAction<string>>;
    setCoreqString: React.Dispatch<React.SetStateAction<string>>;
};

export interface LayoutContextType {
  courses: CourseList;
  setCourses: React.Dispatch<React.SetStateAction<CourseList>>;

  coursesUsed: CoursesUsed;
  setCoursesUsed: React.Dispatch<React.SetStateAction<CoursesUsed>>;

  coursesOnGrid: CoursesOnGrid;
  setCoursesOnGrid: React.Dispatch<React.SetStateAction<CoursesOnGrid>>;

  dependencies: Map<UniqueIdentifier, Set<UniqueIdentifier>>;
  setDependencies: React.Dispatch<
    React.SetStateAction<Map<UniqueIdentifier, Set<UniqueIdentifier>>>
  >;

  savedLayouts: savedLayout[];
  setSavedLayouts: React.Dispatch<React.SetStateAction<savedLayout[]>>;

  curriculumId: string;
  setCurriculumId: React.Dispatch<React.SetStateAction<string>>;

  showSixth: boolean;
  setShowSixth: React.Dispatch<React.SetStateAction<boolean>>;

  coursesVersion: number;
  setCoursesVersion: React.Dispatch<React.SetStateAction<number>>;

  magellanYears: SavedYears;
  setMagellanYears: React.Dispatch<React.SetStateAction<SavedYears>>;

  magellanEntered: Entered;
  setMagellanEntered: React.Dispatch<React.SetStateAction<Entered>>;
}

interface CourseIdentifierWithoutCode {
    name: string;
    preq?: (string | string[])[];
    coreq?: (string | string[])[];
    color?: string;
    streams?: number[];
    kernel?: boolean;
    group?: string; // 2026 curricula group id (A, B or C)
};

export type CourseCardPropsWithoutCode = 
    CourseIdentifierWithoutCode & 
    ValidTermAvailability &
    ValidCourseTypeFlags;

export type CourseList = {
    [code: string]: CourseCardPropsWithoutCode;
}

export interface StreamRequirements {
    streamCounts: Record<number, number>;
    breadthStreams: number[];
    depthStreams: number[];
    hasBreadth: boolean;
    hasDepth: boolean;
    hasCS: boolean;
    hasHSS: boolean;
    hasSciMath: boolean;
    hasEconomics: boolean;
    hasCapstone: boolean;
    ceOrEE: string | null;
};

export type StudyTerm = `${3 | 4 | 5}${'F' | 'S'}`;
export type YearTerm = StudyTerm | 'XX';
export type GridPositionBase = `${YearTerm}.${1 | 2 | 3 | 4 | 5 | 6}`;
export type GridPosition = GridPositionBase | '';

type FifthYearSlot = Extract<GridPositionBase, `5${string}`>;
export type CoursesOnGrid = Record<Exclude<GridPositionBase, FifthYearSlot>, string>
    & Partial<Record<FifthYearSlot, string>>;
export type CoursesUsed = Record<string, GridPosition>;
export type ValidYearTerms = Record<YearTerm, boolean>
export type addDependenciesProps = {
    code: UniqueIdentifier;
    courses: CourseList;
    dependencies: Map<UniqueIdentifier, Set<UniqueIdentifier>>;
    setDependencies?: React.Dispatch<React.SetStateAction<Map<UniqueIdentifier, Set<UniqueIdentifier>>>>;
}
export type savedLayout = {
  name: string;
  str: string;
};

export interface ValidYearTermsProps {
    coursesOnGrid: CoursesOnGrid;
    coursesUsed: CoursesUsed;
    course: CourseCardPropsWithoutCode;
}

export interface fulfillsCoreqProps {
    coursesOnGrid: CoursesOnGrid;
    coursesUsed: CoursesUsed;
    code: string;
}

export interface CourseGridProps {
    setCustomInfo: React.Dispatch<React.SetStateAction<CourseCardProps>>;
    setPreqString: React.Dispatch<React.SetStateAction<string>>;
    setCoreqString: React.Dispatch<React.SetStateAction<string>>;
}

export interface ParseString {
    courses: CourseList;
    coursesOnGrid: CoursesOnGrid;
    coursesUsed: CoursesUsed;
    dependencies: Map<UniqueIdentifier, Set<UniqueIdentifier>>;
}

export interface PresetProps {
    name: string;
    index: number;
    clicked?: boolean;
    loadPreset: (index: number) => void;
}

export interface SubmitButtonProps {
    children: React.ReactNode;
    additionalStyles?: string;
    disabled?: boolean;
    testId?: string;
    variant?: 'primary' | 'danger';
}

export interface TextInputProps {
  name: string;
  value: string;
  placeholder: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  testId?: string;
  minWidth?: string;
  searchIcon?: boolean;
}

export interface CourseFormProps {
    customInfo: CourseCardProps;
    setCustomInfo: React.Dispatch<React.SetStateAction<CourseCardProps>>;
    preqString: string;
    setPreqString: React.Dispatch<React.SetStateAction<string>>;
    coreqString: string;
    setCoreqString: React.Dispatch<React.SetStateAction<string>>;
}

export interface FilterState {
    searchTerm: string;
    streams: string[]; // curriculum group ids
    availableF: boolean;
    availableS: boolean;
    isCS: boolean;
    isHSS: boolean;
    isSciMath: boolean;
    isArtSci: boolean;
    isEng: boolean;
    isKernel?: boolean;
};

export interface AuthContextType {
  user: User | null;
  signedIn: boolean;
  loading: boolean;
}