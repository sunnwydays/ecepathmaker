import { PlanTerms } from "../utils/planner/parsePlan";

// One complete plan per curriculum, for the "See an example" button. A test
// checks that each one still graduates with no misplaced course.
export const examplePlans: Record<string, PlanTerms> = {
  "ece-pre2026": {
    "3F": ["ECE302", "ECE344", "ECE345", "ECE361", "JRE420"],
    "3S": ["ECE311", "ECE334", "ECE342", "ECE472", "HPS120"],
    "4F": ["ECE496", "ECE421", "ECE454", "ECE552", "TEP444"],
    "4S": ["ECE497", "ECE419", "ECE532", "ECE568", "JRE410"],
  },
  "ele-2026": {
    "3F": ["ECE302", "ECE314", "ECE331", "ECE335", "JRE420"],
    "3S": ["ECE311", "ECE316", "ECE318", "ECE472", "HPS120"],
    "4F": ["ECE496", "ECE367", "ECE427", "ECE520", "TEP444"],
    "4S": ["ECE497", "ECE342", "ECE421", "ECE463", "JRE410"],
  },
  "cpe-2026": {
    "3F": ["ECE302", "ECE344", "ECE345", "ECE361", "JRE420"],
    "3S": ["ECE311", "ECE334", "ECE342", "ECE472", "HPS120"],
    "4F": ["ECE496", "ECE367", "ECE454", "ECE552", "TEP444"],
    "4S": ["ECE497", "ECE419", "ECE421", "ECE568", "JRE410"],
  },
};
