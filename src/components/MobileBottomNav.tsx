import React from "react";
import { NavLink } from "react-router-dom";
import { LayoutGrid, Plus } from "lucide-react";
import { cn } from "../lib/utils";
import { useAuthStore } from "../stores/authStore";
import { useUIStore } from "../stores/uiStore";
import { getMobileTabItems, hasMobileQuickActions } from "../config/navigation";
import { useSlidePanelSafe } from "../context/SlidePanelContext";

const ActiveMark: React.FC<{ show: boolean }> = ({ show }) => (
  <span
    aria-hidden="true"
    className={cn(
      "absolute top-0 left-1/2 -translate-x-1/2 h-[3px] w-8 rounded-b-full bg-primary transition-opacity duration-200",
      show ? "opacity-100" : "opacity-0"
    )}
  />
);

/**
 * Fixed mobile bottom tab bar with proper iOS safe-area additive padding.
 * Shows center Quick Action (+) FAB only for roles that actually have quick actions.
 */
export function MobileBottomNav() {
  const userRole = useAuthStore((state) => state.user?.role);
  const setMobileMoreOpen = useUIStore((state) => state.setMobileMoreOpen);
  const setMobileQuickActionOpen = useUIStore((state) => state.setMobileQuickActionOpen);
  const slidePanel = useSlidePanelSafe();

  const showFab = hasMobileQuickActions(userRole);
  const tabs = getMobileTabItems(userRole);
  const leftTabs = showFab ? tabs.slice(0, 2) : tabs.slice(0, 3);
  const rightTabs = showFab ? tabs.slice(2, 3) : [];

  const handleTabClick = () => {
    slidePanel?.closeAllPanels();
  };

  return (
    <nav
      className="mobile-bottom-nav fixed bottom-0 left-0 right-0 z-40 md:hidden bg-surface/95 backdrop-blur-md border-t border-outline-variant/60 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] pb-[env(safe-area-inset-bottom)]"
      aria-label="Điều hướng di động"
    >
      <div className="h-16 flex justify-between items-center px-1">
        {/* Left Navigation Tabs */}
        {leftTabs.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={handleTabClick}
              className={({ isActive }) =>
                cn(
                  "relative flex-1 min-h-11 flex flex-col items-center justify-center h-full gap-0.5 transition-colors active:scale-95",
                  isActive
                    ? "text-primary font-bold"
                    : "text-on-surface-variant font-medium hover:text-on-surface"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <ActiveMark show={isActive} />
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.5 : 2} />
                  <span className="text-[11px] truncate max-w-full px-1">
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}

        {/* Center Elevated Floating Action Button (only when role has quick actions) */}
        {showFab && (
          <div className="flex-1 flex justify-center items-center h-full relative -top-3">
            <button
              type="button"
              onClick={() => {
                slidePanel?.closeAllPanels();
                setMobileQuickActionOpen(true);
              }}
              aria-label="Thao tác nhanh"
              className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-lg shadow-primary/30 border-4 border-surface active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="w-6 h-6" strokeWidth={2.75} />
            </button>
          </div>
        )}

        {/* Right Navigation Tabs */}
        {rightTabs.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={handleTabClick}
              className={({ isActive }) =>
                cn(
                  "relative flex-1 min-h-11 flex flex-col items-center justify-center h-full gap-0.5 transition-colors active:scale-95",
                  isActive
                    ? "text-primary font-bold"
                    : "text-on-surface-variant font-medium hover:text-on-surface"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <ActiveMark show={isActive} />
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.5 : 2} />
                  <span className="text-[11px] truncate max-w-full px-1">
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}

        {/* "Menu" Sheet Trigger */}
        <button
          type="button"
          onClick={() => {
            slidePanel?.closeAllPanels();
            setMobileMoreOpen(true);
          }}
          className="relative flex-1 min-h-11 flex flex-col items-center justify-center h-full gap-0.5 text-on-surface-variant hover:text-on-surface font-medium active:scale-95 cursor-pointer"
        >
          <LayoutGrid className="w-5 h-5" />
          <span className="text-[11px] truncate max-w-full px-1">Menu</span>
        </button>
      </div>
    </nav>
  );
}
