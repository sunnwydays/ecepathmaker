import { fireEvent, screen } from "@testing-library/react";
import PlanSettings from "../forms/PlanSettings";
import { probe, renderInLayout, storeGrid } from "../../test-utils/renderInLayout";

const line = () => screen.getByTestId("plan-settings");
const controls = () => screen.getByTestId("curriculum-picker").closest("div.hidden");

beforeEach(() => {
  localStorage.clear();
  jest.useFakeTimers({ now: new Date(2026, 11, 15) });
});
afterEach(() => jest.useRealTimers());

it("says the settings in one line, with the controls behind Edit", () => {
  renderInLayout(<PlanSettings />);
  expect(line()).toHaveTextContent(
    "Admitted before Fall 2026 (6 areas) · 3rd year starts Fall 2027 · 4th year starts Fall 2029 · Edit"
  );
  expect(controls()).not.toBeNull();

  const edit = screen.getByRole("button", { name: "Edit" });
  expect(edit).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(edit);
  expect(controls()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(controls()).not.toBeNull();
});

it("follows the curriculum, the years and Year 5", () => {
  renderInLayout(<PlanSettings />);
  fireEvent.change(screen.getByTestId("curriculum-picker"), { target: { value: "cpe-2026" } });
  fireEvent.change(screen.getByTestId("third-year"), { target: { value: "2026" } });
  expect(probe().curriculumId).toBe("cpe-2026");
  expect(line()).toHaveTextContent("3rd year starts Fall 2026 · 4th year starts Fall 2028");
  expect(line()).not.toHaveTextContent("5th year");
  fireEvent.click(screen.getByTestId("toggle-year-five"));
  expect(line()).toHaveTextContent("5th year starts Fall 2028");
});

it("can leave the grid toggles out", () => {
  renderInLayout(<PlanSettings toggles={false} />);
  expect(screen.queryByTestId("toggle-year-five")).not.toBeInTheDocument();
  expect(screen.queryByTestId("toggle-sixth")).not.toBeInTheDocument();
  expect(screen.getByTestId("third-year")).toBeInTheDocument();
});

it("says why a filled column cannot be turned off", () => {
  storeGrid({ "3F.6": "ECE302" });
  renderInLayout(<PlanSettings />);
  fireEvent.click(screen.getByTestId("toggle-sixth"));
  expect(screen.getByText("Move the courses out of the 6th column first")).toBeInTheDocument();
});
