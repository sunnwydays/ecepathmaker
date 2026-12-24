// Arts & Science seats reserved for engineering students, by course code and
// term. Totals over all reserved sections; replace the whole file each year.
// Source: docs/magellan/reserved-seats-2026-27.md
export const RESERVED_SEATS_YEAR = "2026-27";

export const reservedSeats: Record<
  string,
  { F?: number; S?: number; Y?: number }
> = {
  CLA204: { F: 30, S: 60 },
  CSC317: { F: 35 },
  CSC343: { F: 50, S: 200 },
  CSC384: { F: 80, S: 195 },
  CSC413: { F: 10, S: 65 },
  ECO101: { F: 40 },
  ECO102: { S: 15 },
  ENV221: { F: 15 },
  ENV350: { F: 73 },
  GGR124: { F: 50 },
  GGR252: { S: 55 },
  HPS200: { F: 5 },
  HPS202: { F: 20 },
  HPS318: { S: 8 },
  HPS319: { F: 8 },
  LIN200: { F: 35, S: 35 },
  MUN202: { F: 30 },
  MUN302: { F: 25 },
  MUN402: { S: 25 },
  PHS209: { F: 2 },
  PHS211: { S: 3 },
  SOC100: { F: 10, S: 32 },
};
