import { fireEvent, screen, within } from "@testing-library/react";
import SetupCard from "../info/SetupCard";
import { probe, renderInLayout, storeGrid } from "../../test-utils/renderInLayout";

const onPaste = jest.fn();
const onDone = jest.fn();
const onClose = jest.fn();
const renderCard = () =>
  renderInLayout(<SetupCard onPaste={onPaste} onDone={onDone} onClose={onClose} />);

const pick = (question: string, answer: string) =>
  fireEvent.click(
    within(screen.getByRole("group", { name: question })).getByRole("button", { name: answer })
  );
const year = (answer: string) => pick("What year are you in?", answer);
const pressed = () =>
  screen.queryAllByRole("button", { pressed: true }).map((button) => button.textContent);
const best = () =>
  screen
    .getAllByRole("button")
    .filter((button) => button.className.includes("!border-green3"))
    .map((button) => button.textContent);
const startAt = (today: Date) => jest.useFakeTimers({ now: today });

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  startAt(new Date(2026, 11, 15));
});
afterEach(() => jest.useRealTimers());

it("has nothing picked at first", () => {
  renderCard();
  expect(pressed()).toEqual([]);
  expect(best()).toEqual([]);
  expect(screen.queryByRole("group", { name: "PEY after 3rd year?" })).not.toBeInTheDocument();
  expect(screen.queryByText(/3rd year starts/)).not.toBeInTheDocument();
});

it("sets the study years and curriculum as soon as the year is picked", () => {
  renderCard();
  year("2nd");
  expect(probe().magellanYears.usual).toEqual({ third: 2027, fourth: 2029 });
  expect(probe().curriculumId).toBe("ece-pre2026");
  expect(screen.getByText(/3rd year starts Fall 2027, 4th year Fall 2029\./)).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "Which program?" })).not.toBeInTheDocument();

  pick("PEY after 3rd year?", "No");
  expect(probe().magellanYears.usual).toEqual({ third: 2027, fourth: 2028 });
});

it.each([
  ["1st", { third: 2028, fourth: 2030 }, "ele-2026"],
  ["2nd", { third: 2027, fourth: 2029 }, "ece-pre2026"],
  ["3rd", { third: 2026, fourth: 2028 }, "ece-pre2026"],
  ["On PEY", { third: 2025, fourth: 2027 }, "ece-pre2026"],
  ["4th", { third: 2024, fourth: 2026 }, "ece-pre2026"],
])("answers for %s", (answer, years, curriculum) => {
  renderCard();
  year(answer);
  expect(probe().magellanYears.usual).toEqual(years);
  expect(probe().curriculumId).toBe(curriculum);
  expect(!!screen.queryByRole("group", { name: "PEY after 3rd year?" })).toBe(answer !== "On PEY");
});

it("asks students admitted from 2026 for their program, Electrical until answered", () => {
  startAt(new Date(2027, 8, 1));
  renderCard();
  year("2nd");
  expect(probe().curriculumId).toBe("ele-2026");
  expect(pressed()).toContain("Electrical");
  pick("Which program?", "Computer");
  expect(probe().curriculumId).toBe("cpe-2026");
});

it("sets the Year 5 study years too when Year 5 is on", () => {
  storeGrid({}, true);
  renderCard();
  year("2nd");
  expect(probe().magellanYears.extended).toEqual({ third: 2027, fourth: 2028, fifth: 2029 });
});

it("points 1st and 2nd years to the example, the others to the paste", () => {
  renderCard();
  for (const answer of ["1st", "2nd"]) {
    year(answer);
    expect(best()).toEqual([expect.stringContaining("See an example plan")]);
  }
  for (const answer of ["3rd", "On PEY", "4th"]) {
    year(answer);
    expect(best()).toEqual([expect.stringContaining("Paste from Magellan")]);
  }
});

it("starts the way the student picks", () => {
  renderCard();
  fireEvent.click(screen.getByText("📋 Paste from Magellan"));
  expect(onPaste).toHaveBeenCalled();
  fireEvent.click(screen.getByText("✏️ Start from scratch"));
  expect(onDone).toHaveBeenLastCalledWith(false);
  expect(screen.getByRole("link", { name: /Draft one with AI/ })).toHaveAttribute("href", "/plan");
  fireEvent.click(screen.getByLabelText("Skip setup"));
  expect(onClose).toHaveBeenCalled();

  fireEvent.click(screen.getByTestId("load-example"));
  expect(onDone).toHaveBeenLastCalledWith(true);
  expect(probe().onGrid["3F.1"]).toBe("ECE302");
});

it("loads the Year 5 variant of the example when Year 5 is on", () => {
  storeGrid({}, true);
  renderCard();
  fireEvent.click(screen.getByTestId("load-example"));
  expect(probe().onGrid["5F.1"]).toBe("ECE496");
});
