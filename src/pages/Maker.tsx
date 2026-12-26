import { useState } from "react";
import { CircleHelp, ClipboardPaste } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { CourseCardProps } from "../types/types";
import {
  CourseForm,
  CourseGrid,
  ImportMagellan,
  LoadLayout,
  MagellanView,
  SaveLayout,
  ViewToggle,
} from "../utils/componentImports";
import Seo from "../components/seo/Seo";
import { hasFifthYear } from "../utils/emptyGrid";
import GettingStarted from "../components/info/GettingStarted";
import { useLayoutContext, useWidePage } from "../components/layout/Layout";
import { iconButton } from "../styles/ui";

const GUIDE_KEY = "hideGuide";

const VIEWS = [
  { id: "grid", label: "Planner grid" },
  { id: "magellan", label: "Magellan view" },
] as const;

const Maker = () => {
  useWidePage();

  // Open for someone with nothing planned. It stays until closed, so that the
  // grid does not jump when the first course lands on it.
  const { coursesOnGrid } = useLayoutContext();
  const [showGuide, setShowGuide] = useState(
    () =>
      localStorage.getItem(GUIDE_KEY) !== "true" &&
      Object.values(coursesOnGrid).every((code) => !code)
  );
  const toggleGuide = (show: boolean) => {
    setShowGuide(show);
    localStorage.setItem(GUIDE_KEY, String(!show));
  };

  const [showImport, setShowImport] = useState(false);

  // In the URL so that a reload halfway through filling in Magellan stays here
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view") === "magellan" ? "magellan" : "grid";

  // Course info for custom course
  const [customInfo, setCustomInfo] = useState<CourseCardProps>({
    code: "",
    name: "",
    preq: [],
    streams: [],
    color: "",
    isCS: false,
    isHSS: false,
    isSciMath: false,
    isArtSci: false,
    onlyF: false,
    onlyS: false,
  });
  const [preqString, setPreqString] = useState("");
  const [coreqString, setCoreqString] = useState("");

  return (
    <div>
      <Seo
        path="/"
        description="UofT Magellan move over, plan your upper-year ECE courses on a drag-and-drop grid that tracks requirements without wait"
      />
      <div className="flex items-start justify-between">
        <ViewToggle
          label="View"
          options={VIEWS}
          value={view}
          onChange={(id) =>
            setSearchParams(id === "magellan" ? { view: id } : {}, { replace: true })
          }
        />
        {view === "grid" && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-expanded={showImport}
              onClick={() => setShowImport(!showImport)}
              className={`gap-2 text-sm dark:text-gray-50 ${iconButton}`}
            >
              <ClipboardPaste aria-hidden className="size-4" />
              Import from Magellan
            </button>
            {!showGuide && (
              <button
                type="button"
                onClick={() => toggleGuide(true)}
                className={`gap-2 text-sm dark:text-gray-50 ${iconButton}`}
              >
                <CircleHelp aria-hidden className="size-4" />
                How it works
              </button>
            )}
          </div>
        )}
      </div>
      {/* Hidden, not unmounted, so the filters are still set on the way back */}
      <div className={view === "grid" ? "" : "hidden"}>
        {showImport && <ImportMagellan onClose={() => setShowImport(false)} />}
        {showGuide && <GettingStarted onDismiss={() => toggleGuide(false)} />}
        <CourseGrid
          setCustomInfo={setCustomInfo}
          setPreqString={setPreqString}
          setCoreqString={setCoreqString}
        />
      </div>
      {view === "magellan" && <MagellanView key={hasFifthYear(coursesOnGrid) ? "extended" : "standard"} />}
      <hr className={`mt-8 stroke-2 ${view === "grid" ? "" : "hidden"}`} />
      <div
        className={`${
          view === "grid" ? "grid" : "hidden"
        } md:grid-cols-2 grid-cols-1 gap-x-16 dark:text-gray-50`}
      >
        <div>
          <h2 className="mt-10 mb-4 text-2xl font-semibold">Load layout</h2>
          <p className=" mb-2 max-w-xl">
            Open one of your saved slots, or paste a layout string (from your own
            backup or a friend)
          </p>
          <LoadLayout />
          <h2 className="mt-8 mb-4 text-2xl font-semibold">Save layout</h2>
          <p className="mb-2 max-w-xl">
            Your grid already saves itself in this browser. Save it to a slot to
            compare different plans, or copy this string to back it up or share
            it. Sign in to get everything on your other devices.
          </p>
          <SaveLayout />
        </div>
        <CourseForm
          customInfo={customInfo}
          setCustomInfo={setCustomInfo}
          preqString={preqString}
          setPreqString={setPreqString}
          coreqString={coreqString}
          setCoreqString={setCoreqString}
        />
      </div>
    </div>
  );
};

export default Maker;
