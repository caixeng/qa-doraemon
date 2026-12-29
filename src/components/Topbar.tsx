import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  Bell,
  ChevronRight,
  LogOut,
  Settings,
  User,
  Sun,
  Moon,
  Calendar,
  Inbox,
  Palette,
} from "lucide-react";
import { cn } from "../lib/utils";
import { Avatar } from "./ui/Avatar";
import { useAppStore } from "../stores/appStore";
import { useAuthStore } from "../stores/authStore";
import { useTheme, DENSITY_OPTIONS } from "../context/ThemeContext";
import { usePresence } from "../context/PresenceContext";
import { ROUTE_TITLES } from "../config/mobileRouteMeta";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { subscribeToTable } from "../lib/supabase";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";

/* ── Types ─────────────────────────────────────────── */

export interface TopbarProps {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  user?: { name: string; role: string; avatar?: string };
  onLogout?: () => void;
}

/* ── Helpers ───────────────────────────────────────── */

const timeAgo = (dateStr: string) => {
  try {
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true, locale: vi });
  } catch {
    return "Vừa xong";
  }
};

/* ── Topbar Component ──────────────────────────────── */

export function Topbar({
  sidebarCollapsed,
  user,
  onLogout,
}: TopbarProps) {
  const location = useLocation();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showOnlineMenu, setShowOnlineMenu] = useState(false);

  const { theme, setTheme, density, setDensity } = useTheme();
  const selectedAcademicYearId = useAppStore((state) => state.selectedAcademicYearId);
  const setSelectedAcademicYearId = useAppStore((state) => state.setSelectedAcademicYearId);

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  // Fetch topbar notifications
  const { data: notificationsResponse } = useQuery({
    queryKey: ["topbar-notifications", currentUser?.school_id],
    queryFn: () => {
      if (!currentUser?.school_id) return { data: { data: [], count: 0 }, error: null, count: 0 };
      return api.getAll<any>(
        "notifications",
        { page: 1, pageSize: 10, sortBy: "sent_at", sortOrder: "desc" },
        { filters: { school_id: currentUser.school_id } }
      );
    },
    enabled: !!currentUser?.school_id,
  });

  const notificationsList = notificationsResponse?.data?.data || [];

  // Realtime subscription
  useEffect(() => {
    if (!currentUser?.school_id) return;

    const channel = subscribeToTable("notifications", () => {
      queryClient.invalidateQueries({ queryKey: ["topbar-notifications", currentUser.school_id] });
      queryClient.invalidateQueries({ queryKey: ["sidebar-unread-count", currentUser.school_id] });
      queryClient.invalidateQueries({ queryKey: ["notifications-list"] });
    });

    return () => {
      channel.unsubscribe();
    };
  }, [currentUser?.school_id, queryClient]);

  // Mark notification as read
  const handleMarkAsRead = async (id: string) => {
    try {
      await api.update("notifications", id, { is_read: true, updated_at: new Date().toISOString() });
      queryClient.invalidateQueries({ queryKey: ["topbar-notifications", currentUser?.school_id] });
      queryClient.invalidateQueries({ queryKey: ["sidebar-unread-count", currentUser?.school_id] });
      queryClient.invalidateQueries({ queryKey: ["notifications-list"] });
    } catch (err) {
      console.error(err);
    }
  };

  // Fetch academic years
  const { data: yearsResponse } = useQuery({
    queryKey: ["academic-years-topbar"],
    queryFn: () =>
      api.getAll<any>("academic_years", {
        page: 1,
        pageSize: 100,
        sortBy: "name",
        sortOrder: "desc",
      }),
  });
  const yearsList = yearsResponse?.data?.data || [];

  // Auto select active year if not selected yet
  useEffect(() => {
    if (!selectedAcademicYearId && yearsList.length > 0) {
      const currentYear = yearsList.find((y: any) => y.is_current) || yearsList[0];
      if (currentYear) {
        setSelectedAcademicYearId(currentYear.id);
      }
    }
  }, [yearsList, selectedAcademicYearId, setSelectedAcademicYearId]);

  // Realtime Online Presence
  const { onlineUsers } = usePresence();
  const displayOnlineUsers =
    onlineUsers.length > 0
      ? onlineUsers
      : currentUser
      ? [
          {
            id: currentUser.id,
            full_name: currentUser.full_name || "Người dùng",
            avatar_url: currentUser.avatar_url || undefined,
            role: currentUser.role || undefined,
            school_id: currentUser.school_id || undefined,
          },
        ]
      : [];
  const visibleOnlineUsers = displayOnlineUsers.slice(0, 4);

  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const onlineMenuRef = useRef<HTMLDivElement>(null);

  const homePath = currentUser?.role === "parent" ? "/guardian" : "/";
  const breadcrumbParts = location.pathname.split("/").filter(Boolean);

  // Close dropdowns on click outside
  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
      setShowNotifications(false);
    }
    if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
      setShowUserMenu(false);
    }
    if (onlineMenuRef.current && !onlineMenuRef.current.contains(e.target as Node)) {
      setShowOnlineMenu(false);
    }
  }, []);

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [handleClickOutside]);

  useEffect(() => {
    setShowNotifications(false);
    setShowUserMenu(false);
    setShowOnlineMenu(false);
  }, [location.pathname]);

  const unreadCount = notificationsList.filter((n: any) => !n.is_read).length;

  return (
    <header
      className={cn(
        "fixed top-0 right-0 z-30 flex items-center justify-between gap-4",
        "h-14 md:h-[72px] px-4 md:px-6 lg:px-8",
        "bg-surface-container-lowest/90 border-b border-outline-variant md:backdrop-blur-md",
        "left-0 md:left-[72px]",
        !sidebarCollapsed && "md:left-[280px]"
      )}
      style={{
        transition: "left 0.25s cubic-bezier(0.25, 0.1, 0.25, 1)",
      }}
    >
      {/* ── Left section ────────────────── */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Interactive Breadcrumb */}
        <nav aria-label="Breadcrumb" className="hidden sm:flex items-center min-w-0">
          <div className="flex items-center gap-1 text-[13px] text-on-surface-variant whitespace-nowrap overflow-hidden">
            <button
              type="button"
              onClick={() => navigate(homePath)}
              className="hover:text-on-surface transition-colors cursor-pointer font-medium"
            >
              Trang chủ
            </button>
            {breadcrumbParts.map((part, i) => {
              const targetPath = `/${breadcrumbParts.slice(0, i + 1).join("/")}`;
              const label = ROUTE_TITLES[targetPath] || part;
              const isLast = i === breadcrumbParts.length - 1;
              return (
                <span key={targetPath} className="flex items-center gap-1">
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {isLast ? (
                    <span className="text-on-surface font-semibold">{label}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate(targetPath)}
                      className="hover:text-on-surface transition-colors cursor-pointer"
                    >
                      {label}
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </nav>

        {/* Academic Year Selector (staff/teacher/admin) */}
        {currentUser?.role !== "parent" && (
          <div className="relative flex items-center justify-center w-9 h-9 md:w-auto md:justify-start md:gap-1.5 md:px-3.5 md:py-1.5 md:h-9 bg-surface-container border border-outline-variant/70 rounded-full select-none shrink-0 ml-1">
            <Calendar className="w-4 h-4 text-primary shrink-0 pointer-events-none" />
            <span className="hidden md:inline text-[12.5px] font-bold text-on-surface truncate max-w-[140px] pointer-events-none tabular-nums">
              {yearsList.find((y: any) => y.id === selectedAcademicYearId)?.name || "Chọn năm học"}
            </span>
            <select
              value={selectedAcademicYearId || ""}
              onChange={(e) => setSelectedAcademicYearId(e.target.value || null)}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              aria-label="Chọn năm học"
            >
              {selectedAcademicYearId === null && (
                <option value="" disabled className="text-on-surface-variant bg-surface-container-low font-medium">
                  Chọn năm học
                </option>
              )}
              {yearsList.map((y: any) => (
                <option key={y.id} value={y.id} className="text-on-surface bg-surface-container-lowest font-semibold">
                  {y.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* ── Right section ───────────────── */}
      <div className="flex items-center gap-2 md:gap-3 shrink-0">
        {/* Compact Click/Keyboard Accessible Online Presence Popover */}
        {displayOnlineUsers.length > 0 && currentUser?.role !== "parent" && (
          <div className="relative border-r border-outline-variant/40 pr-3" ref={onlineMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowOnlineMenu((v) => !v);
                setShowNotifications(false);
                setShowUserMenu(false);
              }}
              aria-expanded={showOnlineMenu}
              aria-label={`Đang trực tuyến ${displayOnlineUsers.length} người`}
              className="flex items-center gap-2 py-1 px-2 rounded-full hover:bg-surface-container-high transition-colors cursor-pointer"
            >
              <div className="flex -space-x-1.5">
                {visibleOnlineUsers.map((u: any) => (
                  <div key={u.id} className="relative">
                    <Avatar
                      src={u.avatar_url}
                      name={u.full_name || "U"}
                      size="sm"
                      status="online"
                    />
                  </div>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-success-container text-on-success-container rounded-full text-[11.5px] font-bold tabular-nums">
                <span className="w-1.5 h-1.5 bg-success rounded-full" />
                {displayOnlineUsers.length}
              </span>
            </button>

            <AnimatePresence>
              {showOnlineMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full right-0 mt-2 w-64 bg-surface border border-outline-variant/70 rounded-2xl shadow-xl overflow-hidden p-2 text-xs z-50"
                >
                  <div className="px-2.5 py-1.5 border-b border-outline-variant/30 font-bold text-primary flex items-center justify-between text-[12px]">
                    <span>Đang trực tuyến ({displayOnlineUsers.length})</span>
                    <span className="w-2 h-2 rounded-full bg-success" />
                  </div>
                  <div className="max-h-48 overflow-y-auto pt-1 space-y-1">
                    {displayOnlineUsers.map((u: any) => (
                      <div key={u.id} className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-surface-container transition-colors">
                        <Avatar src={u.avatar_url} name={u.full_name} size="xs" status="online" />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-on-surface truncate text-[12px]">
                            {u.full_name}{" "}
                            {currentUser && u.id === currentUser.id && (
                              <span className="text-primary font-bold">(Bạn)</span>
                            )}
                          </div>
                          <div className="text-[11px] text-on-surface-variant truncate uppercase font-medium">
                            {u.role || "thành viên"}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors cursor-pointer"
          aria-label={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
        >
          {theme === "dark" ? (
            <Sun className="w-4.5 h-4.5" />
          ) : (
            <Moon className="w-4.5 h-4.5" />
          )}
        </button>

        {/* ── Notifications ─────────────── */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowUserMenu(false);
              setShowOnlineMenu(false);
            }}
            className={cn(
              "relative w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center cursor-pointer",
              "text-on-surface-variant transition-colors",
              showNotifications
                ? "bg-primary-container text-on-primary-container"
                : "hover:bg-surface-container-high hover:text-on-surface"
            )}
            aria-label="Thông báo"
            aria-expanded={showNotifications}
          >
            <Bell className="w-4.5 h-4.5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-error ring-2 ring-surface-container-lowest" />
            )}
          </button>

          <AnimatePresence>
            {showNotifications && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-full mt-2 w-80 md:w-96 bg-surface rounded-2xl shadow-xl border border-outline-variant/60 overflow-hidden z-50"
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-outline-variant/40">
                  <h3 className="text-[14px] font-bold text-on-surface">
                    Thông báo
                  </h3>
                  {unreadCount > 0 && (
                    <span className="text-[12px] font-semibold text-on-primary-container bg-primary-container px-2 py-0.5 rounded-full tabular-nums">
                      {unreadCount} mới
                    </span>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {notificationsList.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-on-surface-variant/75 text-xs font-semibold gap-2">
                      <Inbox className="w-6 h-6 opacity-60" aria-hidden="true" />
                      <span>Hộp thư thông báo trống</span>
                    </div>
                  ) : (
                    notificationsList.map((notif: any) => (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() => !notif.is_read && handleMarkAsRead(notif.id)}
                        className={cn(
                          "w-full text-left px-4 py-3 hover:bg-surface-container/60 transition-colors border-b border-outline-variant/20 last:border-0 cursor-pointer",
                          !notif.is_read && "bg-primary-container/25"
                        )}
                      >
                        <div className="flex gap-3">
                          {!notif.is_read && (
                            <span className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                          )}
                          <div className={cn("min-w-0", notif.is_read && "ml-5")}>
                            <p className="text-[13px] font-semibold text-on-surface truncate">
                              {notif.title}
                            </p>
                            <p className="text-[12px] text-on-surface-variant mt-0.5 line-clamp-2">
                              {notif.content}
                            </p>
                            <p className="text-[12px] text-on-surface-variant/70 mt-1">
                              {timeAgo(notif.sent_at || notif.created_at)}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div className="px-4 py-2.5 border-t border-outline-variant/40">
                  <button
                    type="button"
                    onClick={() => navigate("/notifications")}
                    className="w-full text-center text-[13px] font-semibold text-primary hover:text-primary/80 transition-colors py-1 cursor-pointer"
                  >
                    Xem tất cả thông báo
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── User menu ─────────────────── */}
        <div className="relative" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => {
              setShowUserMenu(!showUserMenu);
              setShowNotifications(false);
              setShowOnlineMenu(false);
            }}
            className={cn(
              "flex items-center gap-2 p-1 pr-2 md:pr-3 rounded-full transition-colors cursor-pointer",
              showUserMenu
                ? "bg-surface-container-high"
                : "hover:bg-surface-container"
            )}
            aria-label="Menu người dùng"
            aria-expanded={showUserMenu}
          >
            <Avatar
              src={user?.avatar}
              name={user?.name || "U"}
              size="sm"
              className="ring-2 ring-primary/30"
            />
            {user && (
              <span className="hidden md:block text-[13px] font-semibold text-on-surface max-w-[110px] truncate">
                {user.name}
              </span>
            )}
          </button>

          <AnimatePresence>
            {showUserMenu && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-full mt-2 w-72 bg-surface rounded-2xl shadow-xl border border-outline-variant/60 overflow-hidden z-50"
              >
                {user && (
                  <div className="px-4 py-3 border-b border-outline-variant/40">
                    <p className="text-[14px] font-semibold text-on-surface truncate">
                      {user.name}
                    </p>
                    <p className="text-[12px] text-on-surface-variant truncate">
                      {user.role}
                    </p>
                  </div>
                )}

                <div className="py-1.5">
                  {[
                    { icon: User, label: "Hồ sơ cá nhân", action: () => navigate("/settings?tab=profile") },
                    { icon: Palette, label: "Giao diện & Màu sắc", action: () => navigate("/settings?tab=appearance") },
                    { icon: Settings, label: "Cài đặt hệ thống", action: () => navigate("/settings") },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        item.action();
                        setShowUserMenu(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] font-medium text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
                    >
                      <item.icon className="w-4 h-4 text-on-surface-variant" />
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Quick Theme + Desktop Density controls */}
                <div className="border-t border-outline-variant/40 py-3 px-4 space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                      Giao diện nền
                    </div>
                    <div className="flex items-center gap-1 rounded-xl bg-surface-variant p-1">
                      {[
                        { value: "light" as const, icon: Sun, label: "Sáng" },
                        { value: "dark" as const, icon: Moon, label: "Tối" },
                      ].map(({ value, icon: Icon, label }) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setTheme(value)}
                          aria-pressed={theme === value}
                          className={cn(
                            "flex-1 flex cursor-pointer items-center justify-center rounded-lg py-1.5 transition-colors text-xs font-semibold gap-1.5",
                            theme === value
                              ? "border border-outline-variant bg-surface shadow-xs text-on-surface"
                              : "text-on-surface-variant hover:text-on-surface"
                          )}
                        >
                          <Icon size={13} />
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                      Mật độ hiển thị
                    </div>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-variant p-1">
                      {DENSITY_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDensity(opt.id)}
                          aria-pressed={density === opt.id}
                          className={cn(
                            "cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition-colors",
                            density === opt.id
                              ? "border border-outline-variant bg-surface shadow-xs text-primary"
                              : "text-on-surface-variant hover:text-on-surface"
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="border-t border-outline-variant/40 py-1.5">
                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] font-medium text-error hover:bg-error-container/40 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Đăng xuất
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
