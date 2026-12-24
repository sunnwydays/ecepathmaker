import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CourseCardProps } from "../types/types";
import {
  CourseForm,
  CourseGrid,
  LoadLayout,
  MagellanView,
  SaveLayout,
} from "../utils/componentImports";
import { navPill, navPillActive, navPillIdle } from "../styles/ui";
import Seo from "../components/seo/Seo";

const VIEWS = [
  { id: "grid", label: "Planner grid" },
  { id: "magellan", label: "Magellan view" },
] as const;

const Maker = () => {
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
      <div
        role="group"
        aria-label="View"
        className="mb-6 inline-flex gap-1 rounded-xl border border-neutral2 p-1 dark:border-gray-500 dark:text-gray-50"
      >
        {VIEWS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() =>
              setSearchParams(id === "magellan" ? { view: id } : {}, { replace: true })
            }
            className={`${navPill} ${view === id ? navPillActive : navPillIdle}`}
          >
            {label}
          </button>
        ))}
      </div>
      {/* Hidden, not unmounted, so the filters are still set on the way back */}
      <div className={view === "grid" ? "" : "hidden"}>
        <CourseGrid
          setCustomInfo={setCustomInfo}
          setPreqString={setPreqString}
          setCoreqString={setCoreqString}
        />
      </div>
      {view === "magellan" && <MagellanView />}
      <hr className="mt-8 stroke-2" />
      <div className="grid md:grid-cols-2 grid-cols-1 gap-x-16 dark:text-gray-50">
        <div>
          <h2 className="mt-10 mb-4 text-2xl font-semibold">Load layout</h2>
          <p className=" mb-2 max-w-xl">
            Paste your previously copied string or load from cache
          </p>
          <LoadLayout />
          <h2 className="mt-8 mb-4 text-2xl font-semibold">Save layout</h2>
          <p className="mb-2 max-w-xl">
            Copy this string and save it for later or store layout in cache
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
