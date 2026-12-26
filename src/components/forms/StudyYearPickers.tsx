import { FC } from "react";
import { input } from "../../styles/ui";
import { MAX_GAP, StudyYears } from "../../utils/magellan";

const YearStart: FC<{
  label: string;
  testId: string;
  previous: number;
  value: number;
  onChange: (year: number) => void;
}> = ({ label, testId, previous, value, onChange }) => (
  <label className="mb-4 flex items-center gap-2 dark:text-gray-50">
    <span className="font-medium">{label}</span>
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      data-testid={testId}
      className={`${input} py-1.5`}
    >
      {Array.from({ length: MAX_GAP }, (_, i) => previous + 1 + i).map((year) => (
        <option key={year} value={year}>
          Fall {year}
          {year === previous + 1 ? " (no gap)" : ""}
          {year === previous + 2 ? " (PEY in between)" : ""}
        </option>
      ))}
    </select>
  </label>
);

interface StudyYearPickersProps {
  years: StudyYears;
  extended: boolean;
  onChange: (years: StudyYears) => void;
}

/** When each study year starts, which decides the session codes */
const StudyYearPickers: FC<StudyYearPickersProps> = ({ years, extended, onChange }) => {
  // Keep the gaps between study years when moving an earlier start.
  const moveYears = (third: number, fourth: number) => {
    const fifth = fourth + (years.fifth ?? years.fourth + 1) - years.fourth;
    onChange(extended ? { third, fourth, fifth } : { third, fourth });
  };

  const now = new Date().getFullYear();
  // Always offers the saved year, however old it is
  const thirdOptions = [
    ...new Set([years.third, ...Array.from({ length: 7 }, (_, i) => now - 3 + i)]),
  ].sort();

  return (
    <>
      <label className="mb-4 flex items-center gap-2 dark:text-gray-50">
        <span className="font-medium">3rd year starts</span>
        <select
          value={years.third}
          onChange={(e) => {
            const third = Number(e.target.value);
            moveYears(third, third + years.fourth - years.third);
          }}
          data-testid="third-year"
          className={`${input} py-1.5`}
        >
          {thirdOptions.map((year) => (
            <option key={year} value={year}>
              Fall {year}
            </option>
          ))}
        </select>
      </label>
      <YearStart
        label="4th year starts"
        testId="fourth-year"
        previous={years.third}
        value={years.fourth}
        onChange={(fourth) => moveYears(years.third, fourth)}
      />
      {extended && (
        <YearStart
          label="5th year starts"
          testId="fifth-year"
          previous={years.fourth}
          value={years.fifth ?? years.fourth + 1}
          onChange={(fifth) => onChange({ ...years, fifth })}
        />
      )}
    </>
  );
};

export default StudyYearPickers;
