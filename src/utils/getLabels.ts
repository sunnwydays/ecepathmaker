import { CourseCardPropsWithoutCode } from "../types/types";
import { getMembership, hasFlag } from "../requirements/evaluate";
import { Curriculum } from "../requirements/types";
import { groupWord } from "./planner/buildPrompt";

// The course fields the label helpers read, plus its code
type LabelProps = CourseCardPropsWithoutCode & { code: string };

// "Area 1 (k)", "Areas 4, 5" or "Group B"
export const getGroupLabel = (
  props: LabelProps,
  curriculum: Curriculum
) => {
  const { groups, kernel } = getMembership(curriculum, props.code, props);
  if (!groups.length) return null;
  const word = groupWord(curriculum);
  if (kernel) return `${word} ${groups[0]} (k)`;
  const list = [...groups].sort((a, b) => a.localeCompare(b)).join(", ");
  return `${word}${groups.length > 1 ? "s" : ""} ${list}`;
};

export const getOtherLabels = (
  props: LabelProps,
  curriculum: Curriculum
) => {
  const labels = [];
  if (props.isCS) labels.push("CS");
  if (props.isHSS) labels.push("HSS");
  if (hasFlag(curriculum, "isSciMath", props.code, props)) labels.push("Sci/Math");
  if (props.isArtSci) labels.push("ArtSci");
  return labels.length ? labels.join(", ") : null;
};

export const getPreqLabels = (preq: (string | string[])[]) => {
  if (!preq?.length) return null;

  return preq
    .map((prereq) => {
      if (Array.isArray(prereq)) {
        return prereq.join(" or ");
      }
      return prereq;
    })
    .join(", ");
};
