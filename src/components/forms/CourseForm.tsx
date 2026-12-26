import { FC, FormEvent, useState } from "react";
import { HexColorPicker, HexColorInput } from "react-colorful";
import { CourseCardPropsWithoutCode, CourseFormProps } from "../../types/types";
import Modal from "../ui/Modal";
import TextInput from "./TextInput";
import { useNotify } from "../info/Notices";
import { useCurriculum, useLayoutContext } from "../layout/Layout";
import { useRestorePlan } from "../../utils/useRestorePlan";
import { hasFlag } from "../../requirements/evaluate";
import { groupHints } from "../../utils/planner/buildPrompt";
import { getBackgroundColor, getGroupColor } from "../../utils/getBackgroundColor";
import { normalizeColor } from "../../utils/normalizeColor";
import {
  validateCourseCode,
  validateCourseName,
  validatePrerequisites,
} from "../../utils/validateCourse";
import {
  buttonDanger,
  buttonPrimary,
  buttonSecondary,
  eyebrow,
  input,
  textError,
  textLink,
} from "../../styles/ui";

const newCourse: CourseCardPropsWithoutCode = {
  name: "",
  streams: [],
  color: "",
  isCS: false,
  isHSS: false,
  isSciMath: false,
  isArtSci: false,
  onlyF: false,
  onlyS: false,
};

/** "A|B, C": commas mean and, | means or */
const reqsToText = (reqs?: (string | string[])[]) =>
  (reqs ?? []).map((req) => (Array.isArray(req) ? req.join("|") : req)).join(", ");

const textToReqs = (text: string): (string | string[])[] =>
  text
    ? text.split(",").map((group) => {
        const codes = group.split("|").map((code) => code.trim().toUpperCase());
        return codes.length > 1 ? codes : codes[0];
      })
    : [];

const errorMessages = {
  code: "Must be 3 letters followed by 3 numbers",
  name: 'Course name cannot contain "%%"',
  preq: "Must be comma (and)- or pipe (or)-separated course codes",
  coreq: "Must be comma (and)- or pipe (or)-separated course codes",
};

const noErrors = { code: false, name: false, preq: false, coreq: false };

/** Adds a course, or edits one. Mounted only while it is open. */
const CourseForm: FC<CourseFormProps> = ({ code: initialCode, onClose }) => {
  const {
    courses,
    setCourses,
    coursesUsed,
    setCoursesUsed,
    setCoursesOnGrid,
    setDependencies,
  } = useLayoutContext();
  const curriculum = useCurriculum();
  const notify = useNotify();
  const restorePlan = useRestorePlan();

  const fill = (code: string) => {
    const course = courses[code];
    return {
      editing: Boolean(course),
      code: course ? code : code.toUpperCase(),
      // Every field comes along, so that what the form does not show is kept
      course: course ?? newCourse,
      preq: reqsToText(course?.preq),
      coreq: reqsToText(course?.coreq),
    };
  };
  const [form, setForm] = useState(() => fill(initialCode));
  const { editing, code, course } = form;
  const [errors, setErrors] = useState(noErrors);
  const [pickColor, setPickColor] = useState(false);

  const taken = !editing && code in courses;
  // A code in the official lists gets its group from the calendar
  const officialGroup = curriculum.membership?.[code]?.group;

  const setText = (field: "code" | "preq" | "coreq", value: string) => {
    setForm((prev) => ({ ...prev, [field]: value.toUpperCase() }));
    setErrors((prev) => ({ ...prev, [field]: false }));
  };

  const change = (changes: Partial<CourseCardPropsWithoutCode>) =>
    setForm((prev) => ({ ...prev, course: { ...prev.course, ...changes } }));

  const toggleStream = (stream: number) => {
    const streams = course.streams ?? [];
    change({
      streams: streams.includes(stream)
        ? streams.filter((s) => s !== stream)
        : [...streams, stream],
    });
  };

  const setGroup = (group: string) =>
    setForm((prev) => {
      // Never store group: undefined (Firestore rejects undefined values)
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { group: _, ...rest } = prev.course;
      return { ...prev, course: group ? { ...rest, group } : rest };
    });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (taken) return;
    const invalid = {
      code: !validateCourseCode(code),
      name: !validateCourseName(course.name),
      preq: !validatePrerequisites(form.preq),
      coreq: !validatePrerequisites(form.coreq),
    };
    setErrors(invalid);
    if (Object.values(invalid).some(Boolean)) return;

    const saved = Object.fromEntries(
      Object.entries({
        ...course,
        preq: textToReqs(form.preq),
        coreq: textToReqs(form.coreq),
        color: normalizeColor(course.color),
      }).filter(([, value]) => value !== undefined)
    ) as unknown as CourseCardPropsWithoutCode;
    setCourses((prev) => ({ ...prev, [code]: saved }));
    // A course that is already somewhere keeps its slot
    setCoursesUsed((prev) => ({ [code]: "", ...prev }));
    notify({ success: true, message: `${code} saved` });
    onClose();
  };

  const handleDelete = () => {
    const position = coursesUsed[code];
    if (position) setCoursesOnGrid((prev) => ({ ...prev, [position]: "" }));
    setCourses((prev) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [code]: _, ...rest } = prev;
      return rest;
    });
    setCoursesUsed((prev) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [code]: _, ...rest } = prev;
      return rest;
    });
    setDependencies((prev) => {
      const next = new Map(prev);
      next.delete(code);
      return next;
    });
    notify({
      success: true,
      message: `${code} deleted`,
      action: { label: "Undo", onClick: restorePlan },
    });
    onClose();
  };

  const error = (field: keyof typeof errorMessages) =>
    errors[field] && <p className={textError}>{errorMessages[field]}</p>;

  const option = "flex items-center gap-2";

  return (
    <Modal open title={editing ? `Edit ${code}` : "Add a course"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" data-testid="course-form">
        {!editing && (
          <div>
            <label className="block text-sm">
              Course code
              <TextInput
                name="code"
                value={code}
                placeholder="ECE444"
                onChange={(e) => setText("code", e.target.value)}
                testId="code-input"
              />
            </label>
            {error("code")}
            {taken && (
              <p className="mt-1 text-sm">
                {code} is already in the list.{" "}
                <button
                  type="button"
                  className={textLink}
                  onClick={() => {
                    setForm(fill(code));
                    setErrors(noErrors);
                  }}
                >
                  Edit it
                </button>
              </p>
            )}
          </div>
        )}
        <div>
          <label className="block text-sm">
            Name
            <TextInput
              name="name"
              value={course.name}
              placeholder="Course Name"
              onChange={(e) => {
                change({ name: e.target.value });
                setErrors((prev) => ({ ...prev, name: false }));
              }}
              testId="name-input"
            />
          </label>
          {error("name")}
        </div>
        <div>
          <label className="block text-sm">
            Prerequisites
            <TextInput
              name="preq"
              value={form.preq}
              placeholder=""
              onChange={(e) => setText("preq", e.target.value)}
              testId="preq-input"
            />
          </label>
          {error("preq")}
        </div>
        <div>
          <label className="block text-sm">
            Corequisites
            <TextInput
              name="coreq"
              value={form.coreq}
              placeholder=""
              onChange={(e) => setText("coreq", e.target.value)}
              testId="coreq-input"
            />
          </label>
          {error("coreq")}
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-300">
            Commas mean and, | means or: ECE244, ECE302|STA286
          </p>
        </div>

        {curriculum.membership ? (
          <fieldset>
            <legend className={`mb-2 ${eyebrow}`}>Group</legend>
            {officialGroup ? (
              <p className="text-sm text-gray-500 dark:text-gray-300">
                Group {officialGroup} (set by the calendar)
              </p>
            ) : (
              <div className="flex flex-wrap gap-4">
                {curriculum.groups.map((g) => (
                  <label key={g.id} className={option} title={groupHints[curriculum.id]?.[g.id]}>
                    <input
                      name="group"
                      type="radio"
                      data-testid={`group-${g.id}`}
                      checked={course.group === g.id}
                      onChange={() => setGroup(g.id)}
                    />
                    <span>{g.label}</span>
                  </label>
                ))}
                <label className={option}>
                  <input
                    name="group"
                    type="radio"
                    data-testid="group-none"
                    checked={!curriculum.groups.some((g) => g.id === course.group)}
                    onChange={() => setGroup("")}
                  />
                  <span>None</span>
                </label>
              </div>
            )}
          </fieldset>
        ) : (
          <fieldset>
            <legend className={`mb-2 ${eyebrow}`}>Areas</legend>
            <div className="grid grid-cols-3 gap-2">
              {curriculum.groups.map((g) => (
                <label key={g.id} className={option} title={groupHints[curriculum.id]?.[g.id]}>
                  <input
                    name="streams"
                    type="checkbox"
                    data-testid={`stream-${g.id}`}
                    checked={course.streams?.includes(Number(g.id)) ?? false}
                    onChange={() => toggleStream(Number(g.id))}
                  />
                  <span>Area {g.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend className={`mb-2 ${eyebrow}`}>Term availability</legend>
          <div className="flex flex-wrap gap-4">
            <label className={option}>
              <input
                type="radio"
                name="term"
                data-testid="only-f"
                checked={!!course.onlyF}
                onChange={() => change({ onlyF: true, onlyS: false })}
              />
              <span>Fall Only</span>
            </label>
            <label className={option}>
              <input
                type="radio"
                name="term"
                data-testid="only-s"
                checked={!!course.onlyS}
                onChange={() => change({ onlyF: false, onlyS: true })}
              />
              <span>Winter Only</span>
            </label>
            <label className={option}>
              <input
                type="radio"
                name="term"
                checked={!course.onlyF && !course.onlyS}
                onChange={() => change({ onlyF: false, onlyS: false })}
              />
              <span>Both Terms</span>
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend className={`mb-2 ${eyebrow}`}>Course type</legend>
          <div className="flex flex-wrap gap-4">
            <label className={option}>
              <input
                type="checkbox"
                data-testid="cs"
                checked={!!course.isCS}
                // Every HSS course is also a CS course
                onChange={() =>
                  change(course.isCS ? { isCS: false, isHSS: false } : { isCS: true })
                }
              />
              <span>CS</span>
            </label>
            <label className={option}>
              <input
                type="checkbox"
                data-testid="hss"
                checked={!!course.isHSS}
                onChange={() =>
                  change(course.isHSS ? { isHSS: false } : { isCS: true, isHSS: true })
                }
              />
              <span>HSS</span>
            </label>
            <label className={option}>
              <input
                type="checkbox"
                data-testid="scimath"
                checked={!!course.isSciMath}
                onChange={() => change({ isSciMath: !course.isSciMath })}
              />
              <span>Sci/Math</span>
            </label>
            <label className={option}>
              <input
                type="checkbox"
                data-testid="artsci"
                checked={!!course.isArtSci}
                onChange={() => change({ isArtSci: !course.isArtSci })}
              />
              <span>ArtSci</span>
            </label>
          </div>
        </fieldset>

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <span
              aria-hidden
              className="size-5 rounded border border-black/20"
              style={{
                backgroundColor: getBackgroundColor(
                  course.color,
                  getGroupColor(curriculum, code, course),
                  hasFlag(curriculum, "isSciMath", code, course),
                  course.isCS,
                  course.isHSS
                ),
              }}
            />
            <span>
              Colour: {course.color ? `#${normalizeColor(course.color) || course.color}` : "automatic"}
            </span>
            <button
              type="button"
              className={textLink}
              aria-expanded={pickColor}
              onClick={() => setPickColor(!pickColor)}
            >
              Change
            </button>
          </div>
          {pickColor && (
            <>
              <HexColorPicker
                color={course.color}
                onChange={(color) => change({ color: color.replace("#", "") })}
              />
              <div className="flex flex-wrap gap-2">
                <HexColorInput
                  name="color"
                  aria-label="Hex colour"
                  color={course.color}
                  onChange={(color) => change({ color: color.replace("#", "") })}
                  placeholder="E0E0E0"
                  className={`w-32 ${input}`}
                />
                <button type="button" className={buttonSecondary} onClick={() => change({ color: "" })}>
                  Use the automatic colour
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={buttonPrimary}>
            Save course
          </button>
          <button type="button" className={buttonSecondary} onClick={onClose}>
            Cancel
          </button>
          {editing && (
            <button type="button" className={`ml-auto ${buttonDanger}`} onClick={handleDelete}>
              Delete course
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
};

export default CourseForm;
