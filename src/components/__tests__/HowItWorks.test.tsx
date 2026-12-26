import { fireEvent, screen } from "@testing-library/react";
import HowItWorks from "../info/HowItWorks";
import { probe, renderInLayout, storeGrid } from "../../test-utils/renderInLayout";

const onClose = jest.fn();

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

it("closes from Got it and from the corner", () => {
  renderInLayout(<HowItWorks onClose={onClose} />);
  fireEvent.click(screen.getByText("Got it"));
  fireEvent.click(screen.getByLabelText("Hide how it works"));
  expect(onClose).toHaveBeenCalledTimes(2);
});

it("offers the example and the AI draft on an empty grid", () => {
  renderInLayout(<HowItWorks onClose={onClose} />);
  expect(screen.getByRole("link", { name: "Draft one with AI" })).toHaveAttribute("href", "/plan");
  fireEvent.click(screen.getByTestId("load-example"));
  expect(probe().onGrid["3F.1"]).toBe("ECE302");
  expect(screen.queryByTestId("load-example")).not.toBeInTheDocument();
});

it("offers neither once something is planned", () => {
  storeGrid({ "3F.1": "ECE302" });
  renderInLayout(<HowItWorks onClose={onClose} />);
  expect(screen.queryByTestId("load-example")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Draft one with AI" })).not.toBeInTheDocument();
});

it("says that an example plan is only an example", () => {
  renderInLayout(<HowItWorks example onClose={onClose} />);
  expect(screen.getByText(/This plan is only an example/)).toBeInTheDocument();
  expect(screen.queryByTestId("load-example")).not.toBeInTheDocument();
});

it("does not promise the side-by-side view to the 2026 curricula", () => {
  localStorage.setItem("curriculum", "cpe-2026");
  renderInLayout(<HowItWorks onClose={onClose} />);
  expect(screen.getByText(/does not cover your curriculum yet/)).toBeInTheDocument();
  expect(screen.queryByText(/beside the real Magellan/)).not.toBeInTheDocument();
});
