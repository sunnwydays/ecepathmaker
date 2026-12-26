import { ReactNode } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Layout, { useLayoutContext } from "../components/layout/Layout";
import { emptyGrid, withFifthYear } from "../utils/emptyGrid";

/** What the component under test changed, read back from the context */
// eslint-disable-next-line react-refresh/only-export-components
const Probe = () => {
  const { curriculumId, magellanYears, coursesOnGrid } = useLayoutContext();
  return (
    <output data-testid="probe">
      {JSON.stringify({
        curriculumId,
        magellanYears,
        onGrid: Object.fromEntries(Object.entries(coursesOnGrid).filter(([, code]) => code)),
      })}
    </output>
  );
};

export const renderInLayout = (children: ReactNode) =>
  render(
    <MemoryRouter>
      <Layout>
        {children}
        <Probe />
      </Layout>
    </MemoryRouter>
  );

export const probe = () =>
  JSON.parse(document.querySelector('[data-testid="probe"]')!.textContent!);

/** The grid the next render starts with */
export const storeGrid = (slots: Record<string, string> = {}, fifthYear = false) => {
  localStorage.setItem(
    "coursesOnGrid",
    JSON.stringify({ ...(fifthYear ? withFifthYear(emptyGrid) : emptyGrid), ...slots })
  );
};
