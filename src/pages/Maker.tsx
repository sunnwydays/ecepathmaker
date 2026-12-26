import { useEffect, useRef, useState } from "react";
import { ClipboardPaste } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  CourseForm,
  CourseGrid,
  ImportMagellan,
  MagellanView,
  ViewToggle,
} from "../utils/componentImports";
import Seo from "../components/seo/Seo";
import SavedPlans from "../components/forms/SavedPlans";
import PlanActions from "../components/grid/PlanActions";
import HowItWorks from "../components/info/HowItWorks";
import SetupCard from "../components/info/SetupCard";
import { useLayoutContext, useWidePage } from "../components/layout/Layout";
import { iconButton } from "../styles/ui";

const GUIDE_KEY = "hideGuide";
const guideDone = () => localStorage.getItem(GUIDE_KEY) === "true";

const VIEWS = [
  { id: "grid", label: "Planner grid" },
  { id: "magellan", label: "Enter in Magellan" },
] as const;

const Maker = () => {
  useWidePage();
  const { coursesOnGrid } = useLayoutContext();
  const planned = Object.values(coursesOnGrid).filter(Boolean).length;

  // One at a time above the grid. The setup is for someone with nothing planned.
  const [panel, setPanel] = useState<"setup" | "import" | "how" | null>(() =>
    guideDone() || planned ? null : "setup"
  );
  // Whether the grid holds the example plan, loaded a moment ago
  const [example, setExample] = useState(false);
  const closeGuide = () => {
    setPanel(null);
    setExample(false);
    localStorage.setItem(GUIDE_KEY, "true");
  };
  // The guide goes on after the import, for someone who came from the setup
  const closeImport = () => setPanel(guideDone() ? null : "how");

  // Courses that arrive together (from the account, or a saved plan) are not a
  // first visit. One by one the setup stays, so that the grid does not jump.
  const plannedBefore = useRef(planned);
  useEffect(() => {
    if (panel === "setup" && planned > plannedBefore.current + 1) closeGuide();
    plannedBefore.current = planned;
  }, [panel, planned]);

  // In the URL so that a reload halfway through filling in Magellan stays here
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view") === "magellan" ? "magellan" : "grid";
  const setView = (id: "grid" | "magellan") =>
    setSearchParams(id === "magellan" ? { view: id } : {}, { replace: true });
  // The link to the Magellan view is far down the page
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  const importing = view === "grid" && panel === "import";
  const [showSaved, setShowSaved] = useState(false);
  // The course that is open in the form, or "" for a new one
  const [editing, setEditing] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  return (
    <div>
      <Seo
        path="/"
        description="UofT Magellan move over, plan your upper-year ECE courses on a drag-and-drop grid that tracks requirements without wait"
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <ViewToggle label="View" options={VIEWS} value={view} onChange={setView} />
          <button
            type="button"
            aria-expanded={importing}
            onClick={() => {
              setView("grid");
              if (importing) closeImport();
              else setPanel("import");
            }}
            className={`gap-2 text-sm dark:text-gray-50 ${iconButton}`}
          >
            <ClipboardPaste aria-hidden className="size-4" />
            Import from Magellan
          </button>
        </div>
        {view === "grid" && (
          <PlanActions
            gridRef={gridRef}
            onSavedPlans={() => setShowSaved(true)}
            showsHelp={panel === "how"}
            onHelp={() => (panel === "how" ? closeGuide() : setPanel("how"))}
          />
        )}
      </div>
      {/* Hidden, not unmounted, so the filters are still set on the way back */}
      <div className={view === "grid" ? "" : "hidden"}>
        {panel === "setup" && (
          <SetupCard
            onPaste={() => setPanel("import")}
            onDone={(loadedExample) => {
              setExample(loadedExample);
              setPanel("how");
            }}
            onClose={closeGuide}
          />
        )}
        {panel === "import" && <ImportMagellan onClose={closeImport} />}
        {panel === "how" && <HowItWorks example={example && planned > 0} onClose={closeGuide} />}
        <CourseGrid gridRef={gridRef} onEdit={setEditing} />
      </div>
      {view === "magellan" && <MagellanView />}
      <SavedPlans open={showSaved} onClose={() => setShowSaved(false)} />
      {editing !== null && (
        <CourseForm key={editing} code={editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
};

export default Maker;
