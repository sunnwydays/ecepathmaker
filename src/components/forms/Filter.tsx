import { FC } from "react";
import { FilterState } from "../../types/types";
import TextInput from "./TextInput";
import { useCurriculum } from "../layout/Layout";
import { defaultFilters } from "../../utils/defaultFilters";
import { groupText, groupWord } from "../../utils/planner/buildPrompt";
import { eyebrow, panelEdge } from "../../styles/ui";

const Filter: FC<{
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  // The Maker has its own search box next to the courses
  hideSearch?: boolean;
  onSubmit?: () => void;
}> = ({ filters, setFilters, hideSearch = false, onSubmit }) => {
  const curriculum = useCurriculum();
  const word = groupWord(curriculum);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, checked } = e.target;

    setFilters((prev) => {
      switch (name) {
        case "searchTerm":
          return { ...prev, searchTerm: value };
        case "streams": {
          const streams = prev.streams.includes(value)
            ? prev.streams.filter((s) => s !== value)
            : [...prev.streams, value];
          return { ...prev, streams };
        }
        default:
          return { ...prev, [name]: checked };
      }
    });
  };
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };

  const resetFilters = () => setFilters({ ...defaultFilters });

  return (
    <div
      className={`
        p-4 mt-4 bg-green1 dark:bg-green3 bg-opacity-50 dark:bg-opacity-70 
        ${panelEdge} text-center items-center flex flex-col dark:text-gray-50
      `}
      data-testid="filter"
    >
      <form 
        className="flex gap-x-8 gap-y-4 justify-center items-center flex-wrap"
        onSubmit={handleSubmit}
      >
        <h2 className="font-semibold text-xl">Filter</h2>
        <button
          type="button"
          onClick={resetFilters}
          className="
            text-sm text-gray-500 hover:text-gray-700 py-2
            dark:text-gray-300 dark:hover:text-gray-200"
          data-testid="reset-filters"
        >
          Reset Filters
        </button>
        {!hideSearch && (
          <div className="space-y-2">
            <TextInput
              name="searchTerm"
              value={filters.searchTerm}
              placeholder="Search by code or name"
              onChange={handleInputChange}
              testId="filter-search"
              searchIcon
            />
          </div>
        )}

        <div className="space-y-2">
          <h3 className={eyebrow}>{word}s</h3>
          <div className="flex gap-4 justify-center">
            {curriculum.groups.map((group) => (
              <label
                key={group.id}
                title={groupText(curriculum, group.id)}
                className="flex items-center gap-2"
              >
                <input
                  name="streams"
                  type="checkbox"
                  value={group.id}
                  onChange={handleInputChange}
                  checked={filters.streams?.includes(group.id)}
                  data-testid={`filter-stream-${group.id}`}
                />
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: group.color }}
                  />
                  {group.label}
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className={eyebrow}>Term Availability</h3>
          <div className="flex gap-4 justify-center">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="availableF"
                value="F"
                onChange={handleInputChange}
                checked={filters.availableF}
                data-testid="filter-fall"
              />
              <span>Fall</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="availableS"
                value="S"
                onChange={handleInputChange}
                checked={filters.availableS}
              />
              <span>Winter</span>
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className={eyebrow}>Course Type</h3>
          <div className="flex gap-4 justify-center">
            <label
              className="flex items-center gap-2"
              title={`The core course of ${word === "Area" ? "an area" : "a group"}, used for breadth`}
            >
              <input
                name="isKernel"
                type="checkbox"
                onChange={handleInputChange}
                checked={Boolean(filters.isKernel)}
                data-testid="filter-kernel"
              />
              <span>Kernel</span>
            </label>
            <label className="flex items-center gap-2" title="Complementary studies">
              <input
                name="isCS"
                type="checkbox"
                onChange={handleInputChange}
                value="CS"
                checked={filters.isCS}
              />
              <span>CS</span>
            </label>
            <label
              className="flex items-center gap-2"
              title="Humanities and social sciences (also counts as CS)"
            >
              <input
                name="isHSS"
                type="checkbox"
                onChange={handleInputChange}
                value="HSS"
                checked={filters.isHSS}
              />
              <span>HSS</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                name="isSciMath"
                type="checkbox"
                onChange={handleInputChange}
                value="SciMath"
                checked={filters.isSciMath}
              />
              <span>Sci/Math</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                name="isArtSci"
                type="checkbox"
                onChange={handleInputChange}
                value="ArtSci"
                checked={filters.isArtSci}
                data-testid="filter-artsci"
              />
              <span>ArtSci</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                name="isEng"
                type="checkbox"
                onChange={handleInputChange}
                value="Eng"
                checked={filters.isEng}
                data-testid="filter-eng"
              />
              <span>Engi</span>
            </label>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Filter;
