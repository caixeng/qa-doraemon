import { useState, type ReactNode } from "react";
import { Search, X, SlidersHorizontal, RotateCcw } from "lucide-react";
import { cn } from "../../lib/utils";

export interface FilterToolbarProps {
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  searchLabel?: string;
  children?: ReactNode;
  extraFilters?: ReactNode;
  extraFiltersLabel?: string;
  actions?: ReactNode;
  onReset?: () => void;
  hasActiveFilters?: boolean;
  className?: string;
}

export function FilterToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Tìm kiếm...",
  searchLabel = "Tìm kiếm",
  children,
  extraFilters,
  extraFiltersLabel = "Bộ lọc",
  actions,
  onReset,
  hasActiveFilters = false,
  className,
}: FilterToolbarProps) {
  const [showExtra, setShowExtra] = useState(false);

  return (
    <div
      className={cn(
        "rounded-2xl border border-outline-variant/50 bg-surface-container-low/70 p-3 space-y-3",
        className
      )}
    >
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 flex-1 min-w-0">
          {onSearchChange !== undefined && (
            <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
              <Search
                className="w-4 h-4 text-on-surface-variant/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchValue ?? ""}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchLabel}
                className={cn(
                  "w-full min-h-11 md:min-h-10 pl-10 pr-10 rounded-xl",
                  "bg-surface text-on-surface text-base md:text-[14px]",
                  "border border-outline-variant placeholder:text-on-surface-variant/50",
                  "transition-colors duration-150",
                  "focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                )}
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Xóa tìm kiếm"
                  className={cn(
                    "absolute right-1.5 top-1/2 -translate-y-1/2",
                    "w-8 h-8 rounded-lg flex items-center justify-center",
                    "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high",
                    "transition-colors cursor-pointer",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  )}
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {children && (
            <div className="flex flex-wrap items-center gap-2">
              {children}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {extraFilters && (
            <button
              type="button"
              onClick={() => setShowExtra((prev) => !prev)}
              aria-expanded={showExtra}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 px-3 min-h-11 md:min-h-10 rounded-xl",
                "text-sm font-medium border transition-colors cursor-pointer",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                showExtra
                  ? "bg-primary-container text-primary border-primary/30"
                  : "bg-surface text-on-surface-variant border-outline-variant hover:bg-surface-container-high hover:text-on-surface"
              )}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>{extraFiltersLabel}</span>
            </button>
          )}

          {hasActiveFilters && onReset && (
            <button
              type="button"
              onClick={onReset}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 px-3 min-h-11 md:min-h-10 rounded-xl",
                "text-sm font-medium text-on-surface-variant hover:text-error",
                "bg-surface hover:bg-error-container/50 border border-outline-variant hover:border-error/30",
                "transition-colors cursor-pointer",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              )}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Đặt lại</span>
            </button>
          )}

          {actions}
        </div>
      </div>

      {extraFilters && showExtra && (
        <div className="pt-3 border-t border-outline-variant/40 flex flex-wrap items-center gap-2.5">
          {extraFilters}
        </div>
      )}
    </div>
  );
}
