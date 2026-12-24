// Each entry describes one change to mockCourses that existing users should
// receive. Append a new entry (with the next version number) whenever
// mockCourses changes in a way existing users need.
export interface CourseUpdate {
  version: number; // 1, 2, 3, ... strictly increasing
  // Add every mockCourses code the user does not have. Used once, for
  // version 1, because nothing was tracked before it.
  addMissing?: true;
  // Replace (or add) these codes with the current mockCourses entry.
  upsert?: string[];
  // Remove these codes (only if they are not on the user's grid).
  remove?: string[];
}

export const courseUpdates: CourseUpdate[] = [
  // ECE390 became second term only (ab4cf58), ECE412 gained a prerequisite (474a745)
  { version: 1, addMissing: true, upsert: ["ECE390", "ECE412"] },
  // ECE435 gained the (ECE216 or ECE355) prerequisite. CIV220 and PHY358 need
  // courses outside the usual ECE path, so they left the default list.
  { version: 2, upsert: ["ECE435"], remove: ["CIV220", "PHY358"] },
  // 2026-27 course list: corrected terms and a title, and more HSS/CS courses.
  {
    version: 3,
    upsert: [
      "ECE461", "ENT200", "ENV100", "HPS120", "ESC203", "FOR308", "HPS202",
      "ENV221", "ENV350", "HPS319", "MUN302", "PHS209", "HPS201", "HPS322",
      "HPS318", "MUN402", "PHS211", "HPS250", "CLA204", "GGR124", "GGR252",
      "HPS200", "LIN200", "SOC100", "APS510", "MUN202", "APS305", "CHE488",
      "ECO102",
    ],
  },
];

export const COURSE_DATA_VERSION =
  courseUpdates[courseUpdates.length - 1].version;
