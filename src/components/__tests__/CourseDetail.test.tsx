import { render, screen } from "@testing-library/react";
import CourseDetail from "../explorer/CourseDetail";
import mockCourses from "../../data/mockCourses";
import { CoursesOnGrid } from "../../types/types";

jest.mock("../../data/reservedSeats", () => ({
  RESERVED_SEATS_YEAR: "2026-27",
  reservedSeats: {
    CSC384: { F: 80, S: 195 },
    CSC317: { F: 35 },
    ECO102: { S: 1 },
    CLA204: { Y: 12 },
  },
}));

jest.mock("../../utils/useAddToGrid", () => ({ useAddToGrid: () => jest.fn() }));

const renderDetail = (code: string) =>
  render(
    <CourseDetail
      code={code}
      courses={mockCourses}
      coursesUsed={{}}
      coursesOnGrid={{} as CoursesOnGrid}
      unlocks={new Map()}
      onSelect={jest.fn()}
    />
  );

describe("CourseDetail reserved seats", () => {
  it.each([
    ["CSC384", "Reserved engineering seats (2026-27): 80 fall, 195 winter"],
    ["CSC317", "Reserved engineering seats (2026-27): 35 fall"],
    ["ECO102", "Reserved engineering seat (2026-27): 1 winter"],
    ["CLA204", "Reserved engineering seats (2026-27): 12 full year"],
  ])("describes %s", (code, text) => {
    const { container } = renderDetail(code);
    expect(container).toHaveTextContent(text);
  });

  it("says nothing for a course without reserved seats", () => {
    renderDetail("ECE302");
    expect(screen.queryByText(/Reserved engineering/)).not.toBeInTheDocument();
  });
});
