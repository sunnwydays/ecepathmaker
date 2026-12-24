import { CourseCardPropsWithoutCode, FilterState } from "../types/types";
import { getMembership, hasFlag } from "../requirements/evaluate";
import { Curriculum } from "../requirements/types";

export const filterCourses = (filters: FilterState, courseCode: string, course: CourseCardPropsWithoutCode, curriculum: Curriculum): boolean => {
    if (!course) return false;

    if (
        filters.searchTerm &&
        !courseCode.toLowerCase().includes(filters.searchTerm.toLowerCase()) &&
        !course.name.toLowerCase().includes(filters.searchTerm.toLowerCase())
    ) {
        return false;
    }

    if (
        filters.streams.length > 0 &&
        !getMembership(curriculum, courseCode, course).groups.some((group) =>
            filters.streams.includes(group)
        )
    ) {
        return false;
    }

    if (!filters.availableF && course.onlyF) return false;
    if (!filters.availableS && course.onlyS) return false;

    if (filters.isCS && !course.isCS) return false;
    if (filters.isHSS && !course.isHSS) return false;
    if (filters.isSciMath && !hasFlag(curriculum, "isSciMath", courseCode, course)) return false;
    if (filters.isArtSci && !course.isArtSci) return false;
    if (filters.isEng && course.isArtSci) return false;
    if (filters.isKernel && !getMembership(curriculum, courseCode, course).kernel) return false;

    return true;
};