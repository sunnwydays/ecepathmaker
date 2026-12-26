import { FC, ReactNode } from "react";
import { cellSize } from "./cellSize";
import { MakerCardProps } from "../../types/types";
import { Draggable } from "../../utils/componentImports";
import { useCurriculum } from "../layout/Layout";
import { hasFlag } from "../../requirements/evaluate";
import {
  getTextColor,
  getBackgroundColor,
  getOtherLabels,
  getPreqLabels,
  getGroupLabel,
  getGroupColor,
} from "../../utils/utilImports";

// A small button on an expanded card. The card itself is a button, so these
// cannot be real ones.
const CardAction: FC<{
  onAct: () => void;
  className: string;
  label?: string;
  testId: string;
  children: ReactNode;
}> = ({ onAct, className, label, testId, children }) => (
  <div
    role="button"
    tabIndex={0}
    aria-label={label}
    data-testid={testId}
    className={className}
    onClick={(e) => {
      e.stopPropagation();
      onAct();
    }}
    onKeyDown={(e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      e.stopPropagation();
      onAct();
    }}
  >
    {children}
  </div>
);

// Details of an expanded card fade in once the size change is under way
const DETAIL_IN = "animate-in fade-in duration-150 delay-150 fill-mode-backwards";

const MakerCard: FC<MakerCardProps> = (props) => {
  const curriculum = useCurriculum();
  const textColor = getTextColor(props.color);
  const groupLabel = getGroupLabel(props, curriculum);
  const otherLabels = getOtherLabels(props, curriculum);

  return (
    <Draggable id={props.id} compact={props.compact} overlay={props.overlay} landed={props.landed}>
      {(isExpanded) => {
        // Compact only applies to the collapsed card; the expanded one is full size
        const compact = props.compact && !isExpanded;
        const action = props.onAdd ?? props.onRemove;
        return (
        <article
          className={`
                    text-xs
                    ${
                      isExpanded
                        ? `w-[10rem] ${
                            action ? "h-[11.5rem] pb-8" : "h-[10rem]"
                          } border-2 border-black border-opacity-20`
                        : cellSize(compact).size
                    }
                    transition-[width,height]
                    flex flex-col items-center justify-center 
                    rounded-md
                    relative
                    ${
                      props.locked
                        ? "border border-dashed border-neutral3 bg-neutral1 text-gray-600 dark:border-gray-500 dark:bg-gray-600 dark:text-gray-200"
                        : textColor
                    }
                    ${props.problem ? "ring-2 ring-comp3 ring-offset-1 dark:ring-offset-gray-700" : ""}
                `}
          style={
            props.locked
              ? undefined
              : {
                  backgroundColor: getBackgroundColor(
                    props.color,
                    getGroupColor(curriculum, props.code, props),
                    hasFlag(curriculum, "isSciMath", props.code, props),
                    props.isCS,
                    props.isHSS
                  ),
                }
          }
        >
          <h1 className={`${compact ? "text-base" : "text-xl"} font-medium`}>
            {props.code}
          </h1>
          <p
            className={`${
              isExpanded
                ? "w-36 line-clamp-3 text-sm"
                : compact
                  ? "w-[5.5rem] line-clamp-2 text-xs leading-tight"
                  : "w-28 line-clamp-2 text-sm"
            } text-center`}
          >
            {props.name}
          </p>
          {groupLabel && (
            <p className={compact ? "text-[10px] leading-tight" : ""}>{groupLabel}</p>
          )}
          {props.locked && !isExpanded && (
            <p className="mt-1 w-28 line-clamp-3 text-center text-[11px] leading-tight">
              🔒 {props.locked}
            </p>
          )}
          {otherLabels && !(props.locked && !isExpanded) && (
            <p
              className={
                compact
                  ? "text-[10px] leading-tight w-[5.5rem] truncate text-center"
                  : ""
              }
            >
              {otherLabels}
            </p>
          )}
          {isExpanded && props.preq && props.preq.length > 0 && (
            <p className={DETAIL_IN}>Preq: {getPreqLabels(props.preq)}</p>
          )}
          {isExpanded && props.coreq && props.coreq.length > 0 && (
            <p className={DETAIL_IN}>Coreq: {getPreqLabels(props.coreq)}</p>
          )}
          {isExpanded && props.problem && (
            <p className={`${DETAIL_IN} px-1 text-center font-semibold leading-tight`}>
              ⚠️ {props.problem}
            </p>
          )}
          {!isExpanded && props.problem && (
            <span
              className="absolute bottom-0 right-0 p-1 text-xs"
              title={props.problem}
              data-testid="problem-badge"
            >
              ⚠️
            </span>
          )}
          {isExpanded && action && (
            <CardAction
              onAct={action}
              testId={props.onAdd ? "card-add" : "card-remove"}
              className={`${DETAIL_IN} absolute bottom-1.5 inset-x-2 rounded-md py-1 text-center text-xs font-semibold ${
                props.onAdd
                  ? "bg-green4 text-white hover:bg-green3"
                  : "bg-white bg-opacity-60 text-black hover:bg-opacity-90"
              }`}
            >
              {props.onAdd ? `+ Add to ${props.addTo ?? "grid"}` : "Remove from grid"}
            </CardAction>
          )}
          {isExpanded && props.onToggleExtra && (
            <div
              className={`${DETAIL_IN} absolute top-0 right-12 flex h-6 items-center rounded-full border border-black border-opacity-30 px-1.5 text-[10px] font-medium ${
                props.isExtra ? "bg-black bg-opacity-30" : "bg-white bg-opacity-20"
              }`}
              onClick={(e) => {
                e.stopPropagation();
                props.onToggleExtra?.();
              }}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.stopPropagation();
                props.onToggleExtra?.();
              }}
              tabIndex={0}
              role="button"
              aria-pressed={Boolean(props.isExtra)}
              title="Extra course: not for degree credit"
              data-testid="toggle-ext"
            >
              EXT
            </div>
          )}
          {isExpanded && props.onEdit && (
            <div // because button cannot be a child of a button
              className={`${DETAIL_IN} absolute top-0 right-6 text-xs rounded-full p-1`}
              onClick={props.onEdit}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                e.stopPropagation();
                props.onEdit?.();
              }}
              tabIndex={0}
              role="button"
              aria-label={`Edit ${props.code}`}
            >
              ✏️
            </div>
          )}
          {props.isExtra && (
            <span
              className="absolute top-0 left-0 text-xs bg-white bg-opacity-20 rounded-full p-1"
              data-testid="ext-badge"
            >
              EXT
            </span>
          )}
          {(() => {
            if (props.onlyF && props.onlyS) {
              console.warn(`WARNING: ${props.code} is marked as only fall and only winter`);
              return null;
            }

            let icon = null;
            if (props.onlyF) icon = "🍂";
            else if (props.onlyS) icon = "❄️";

            return icon && (
              <span
                className="absolute top-0 right-0 text-xs bg-white bg-opacity-20 rounded-full p-1"
                title={props.onlyF ? "Fall only" : "Winter only"}
              >
                {icon}
              </span>
            );
          })()}
        </article>
        );
      }}
    </Draggable>
  );
};

export default MakerCard;
