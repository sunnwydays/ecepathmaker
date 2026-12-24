// The course tables on Magellan's "Edit Profile" page for students admitted
// before Fall 2026, copied from the page itself (December 2026) so our Magellan
// view can sit next to it row for row. This is Magellan's list, not ours: it is
// kept apart from mockCourses on purpose, and the two can differ.
//
// Each area has a fall and a winter column. In a column the kernel courses
// come first, then the rest, both in alphabetical order.
export interface MagellanArea {
  title: string;
  kernels: { F: string[]; S: string[] };
  others: { F: string[]; S: string[] };
}

const codes = (list: string) => list.split(" ");

export const magellanAreas: MagellanArea[] = [
  {
    title: "Area 1: Photonics & Semiconductor Physics",
    kernels: { F: codes("ECE318 ECE335"), S: codes("ECE318") },
    others: {
      F: codes("ECE427 ECE435 ECE442"),
      S: codes("ECE330 ECE437 ECE469"),
    },
  },
  {
    title: "Area 2: Electromagnetics & Energy Systems",
    kernels: { F: codes("ECE314 ECE320"), S: codes("ECE313") },
    others: {
      F: codes("BME595 ECE424 ECE520 ECE526"),
      S: codes("ECE422 ECE463"),
    },
  },
  {
    title: "Area 3: Analog & Digital Electronics",
    kernels: { F: codes("ECE331 ECE334"), S: codes("ECE334") },
    others: {
      F: codes("ECE424 ECE430 ECE435 ECE446"),
      S: codes("ECE412 ECE437 ECE532"),
    },
  },
  {
    title: "Area 4: Control, Communications & Signal Processing",
    kernels: { F: codes("ECE311 ECE316"), S: codes("ECE311 ECE316") },
    others: {
      F: codes(
        "BME445 BME595 ECE302 ECE410 ECE417 ECE421 ECE431 ECE441 ECE446 ECE470 ECE537"
      ),
      S: codes(
        "BME331 ECE302 ECE368 ECE381 ECE411 ECE421 ECE422 ECE462 ECE464 ECE469 ECE470 ECE516"
      ),
    },
  },
  {
    title: "Area 5: Computer Hardware & Computer Networks",
    kernels: { F: codes("ECE361"), S: codes("ECE342 ECE361 ECE390") },
    others: {
      F: codes("ECE302 ECE461 ECE537 ECE552 ECE568"),
      S: codes("ECE302 ECE462 ECE464 ECE466 ECE469 ECE532 ECE568"),
    },
  },
  {
    title: "Area 6: Software",
    kernels: { F: codes("ECE344 ECE345"), S: codes("ECE344 ECE345") },
    others: {
      F: codes(
        "APS360 CSC317 CSC343 CSC384 ECE326 ECE444 ECE454 ECE461 ECE467 ECE568"
      ),
      // CSC384H5 is the UTM section, a separate row in Magellan
      S: codes("APS360 CSC343 CSC384 CSC384H5 ECE419 ECE448 ECE484 ECE568"),
    },
  },
  {
    title: "Area 7: Science/Math Electives",
    kernels: { F: [], S: [] },
    others: {
      F: codes(
        "APM346 BME440 BME455 CHE353 CIV220 CIV300 ECE302 ECE367 ECE537 ESC384 PHY356"
      ),
      S: codes(
        "APM346 BME331 CHE354 CIV300 ECE302 ECE330 ECE368 ECE448 PHY358 PHY365"
      ),
    },
  },
];

// Names of the courses in the tables that are not in mockCourses
export const magellanOnlyNames: Record<string, string> = {
  APM346: "Partial Differential Equations",
  CIV220: "Urban Engineering Ecology",
  CSC384H5: "Introduction to Artificial Intelligence",
  PHY356: "Quantum Mechanics I",
  PHY358: "Atoms, Molecules and Solids",
};

// Our grid splits a capstone into two halves; Magellan has one full-year course
export const magellanCapstones: [code: string, secondHalf: string][] = [
  ["ECE496", "ECE497"],
  ["APS490", "APS491"],
  ["BME498", "BME499"],
];
