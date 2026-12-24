import { reservedSeats } from "../reservedSeats";
import mockCourses from "../mockCourses";

describe("reservedSeats", () => {
  it("only lists codes that exist in mockCourses", () => {
    Object.keys(reservedSeats).forEach((code) => {
      expect(mockCourses).toHaveProperty(code);
    });
  });
});
