import { savedLayout } from "../types/types";

export const LAYOUT_SLOTS = 4;

export const isFreeSlot = (layout?: savedLayout) => !layout?.name;

/** Puts a layout in a slot. Firestore rejects gaps, so empty slots before it get a blank. */
export const putLayout = (
  layouts: savedLayout[],
  index: number,
  layout: savedLayout
): savedLayout[] =>
  Array.from({ length: Math.max(layouts.length, index + 1) }, (_, i) =>
    i === index ? layout : layouts[i] ?? { name: "", str: "" }
  );
