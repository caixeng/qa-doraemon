import { NavLink, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MobileBottomSheet } from "./mobile/MobileBottomSheet";
import {
  LogOut,
  Sun,
  Moon,
  ShieldCheck,
  Calendar,
  Palette,
  ChevronRight,
} from "lucide-react";
import { useAuthStore } from "../stores/authStore";
import { useAppStore } from "../stores/appStore";
import { signOut } from "../lib/supabase";
import { api } from "../lib/api";
import { mainNavItems, bottomNavItems, type UserRole, type NavItem } from "../config/navigation";
import { useTheme } from "../context/ThemeContext";
import { Avatar } from "./ui/Avatar";
import { cn } from "../lib/utils";
import { useSlidePanelSafe } from "../context/SlidePanelContext";

interface MobileMoreSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export function MobileMoreSheet({ isOpen, onClose }: MobileMoreSheetProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const selectedAcademicYearId = useAppStore((s) => s.selectedAcademicYearId);
  const setSelectedAcademicYearId = useAppStore((s) => s.setSelectedAcademicYearId);
  const { theme, setTheme } = useTheme();
  const slidePanel = useSlidePanelSafe();

  const userRole = user?.role as UserRole | undefined;

  const { data: yearsResponse } = useQuery({
    queryKey: ["academic-years-topbar"],
    queryFn: () =>
      api.getAll<any>("academic_years", {
        page: 1,
        pageSize: 100,
        sortBy: "name",
        sortOrder: "desc",
      }),
    enabled: isOpen && userRole !== "parent",
  });
  const yearsList = yearsResponse?.data?.data || [];

  const roleLabels: Record<string, string> = {
    admin: "Quản trị viên",
    teacher: "Giáo viên mầm non",
    staff: "Nhân viên",
    parent: "Phụ huynh học sinh",
  };

  const handleNavigate = () => {
    onClose();
    slidePanel?.closeAllPanels();
  };

  const handleLogout = async () => {
    onClose();
    slidePanel?.closeAllPanels();
    try {
      await signOut();
    } catch (err) {
      console.warn("[MobileMoreSheet] Failed to sign out from Supabase:", err);
    } finally {
      logout();
      navigate("/login", { replace: true });
    }
  };

  const isAllowed = (item: NavItem) =>
    !item.roles || (userRole && item.roles.includes(userRole));

  const groups: NavGroup[] = [
    {
      title: "Học tập & Trẻ em",
      items: [
        mainNavItems.find((i) => i.to === "/students")!,
        mainNavItems.find((i) => i.to === "/classes")!,
        mainNavItems.find((i) => i.to === "/attendance")!,
        mainNavItems.find((i) => i.to === "/weekly-plans")!,
        mainNavItems.find((i) => i.to === "/evaluations")!,
        mainNavItems.find((i) => i.to === "/health")!,
      ]
        .filter(Boolean)
        .filter(isAllowed),
    },
    {
      title: "Nhân sự & Vận hành",
      items: [
        mainNavItems.find((i) => i.to === "/teachers")!,
        mainNavItems.find((i) => i.to === "/teacher-attendance")!,
        mainNavItems.find((i) => i.to === "/nutrition")!,
        mainNavItems.find((i) => i.to === "/finance")!,
        mainNavItems.find((i) => i.to === "/reports")!,
        mainNavItems.find((i) => i.to === "/audit-log")!,
      ]
        .filter(Boolean)
        .filter(isAllowed),
    },
    {
      title: "Hệ thống & Tiện ích",
      items: [
        mainNavItems.find((i) => i.to === "/")!,
        bottomNavItems.find((i) => i.to === "/notifications")!,
        bottomNavItems.find((i) => i.to === "/settings")!,
        mainNavItems.find((i) => i.to === "/guardian")!,
      ]
        .filter(Boolean)
        .filter(isAllowed),
    },
  ].filter((g) => g.items.length > 0);

  return (
    <MobileBottomSheet isOpen={isOpen} onClose={onClose} title="Menu Chức Năng">
      <div className="space-y-5 pb-6">
        {/* Thẻ thông tin cá nhân */}
        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/60 shadow-2xs">
          <Avatar
            src={user?.avatar_url}
            name={user?.full_name || "User"}
            className="w-12 h-12 rounded-2xl ring-2 ring-primary/20 shrink-0 shadow-xs"
          />
          <div className="flex-1 min-w-0">
            <h4 className="font-bold text-sm text-on-surface truncate">
              {user?.full_name || "Người dùng"}
            </h4>
            <p className="text-[12px] text-on-surface-variant truncate">
              {user?.email || "—"}
            </p>
            <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase bg-primary-container text-on-primary-container">
              <ShieldCheck className="w-3 h-3" />
              <span>{roleLabels[userRole || ""] || "Thành viên"}</span>
            </div>
          </div>
        </div>

        {/* Bộ chọn Năm học trên di động */}
        {userRole !== "parent" && yearsList.length > 0 && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-surface-container-low border border-outline-variant/60">
            <div className="flex items-center gap-2 text-xs font-bold text-on-surface">
              <Calendar className="w-4 h-4 text-primary shrink-0" />
              <span>Năm học</span>
            </div>
            <select
              value={selectedAcademicYearId || ""}
              onChange={(e) => setSelectedAcademicYearId(e.target.value || null)}
              aria-label="Chọn năm học"
              className="rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-sm font-semibold text-on-surface min-h-10 cursor-pointer"
            >
              {yearsList.map((y: any) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Lưới phân hệ 4 cột */}
        {groups.map((group) => (
          <section key={group.title} className="space-y-2">
            <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-on-surface-variant px-1">
              {group.title}
            </h5>
            <div className="grid grid-cols-4 gap-2">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={handleNavigate}
                    className={({ isActive }) =>
                      cn(
                        "flex flex-col items-center justify-center gap-1.5 p-2 rounded-2xl border transition-colors text-center min-h-[4.75rem] active:scale-95",
                        isActive
                          ? "bg-primary-container/60 border-primary text-on-primary-container font-bold shadow-xs"
                          : "bg-surface border-outline-variant/50 text-on-surface hover:bg-surface-container-high font-medium"
                      )
                    }
                  >
                    <div className="w-9 h-9 rounded-xl bg-surface-container flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-primary" strokeWidth={2} />
                    </div>
                    <span className="text-[11px] leading-tight line-clamp-2 px-0.5">
                      {item.label}
                    </span>
                  </NavLink>
                );
              })}
            </div>
          </section>
        ))}

        {/* Cài đặt nhanh giao diện */}
        <section className="space-y-2.5 pt-2 border-t border-outline-variant/40">
          <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-on-surface-variant px-1">
            Giao diện ứng dụng
          </h5>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTheme("light")}
              aria-pressed={theme === "light"}
              className={cn(
                "min-h-11 flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-colors active:scale-95 cursor-pointer",
                theme === "light"
                  ? "bg-primary text-on-primary border-primary shadow-xs"
                  : "bg-surface text-on-surface border-outline-variant/60 hover:bg-surface-container"
              )}
            >
              <Sun className="w-4 h-4" />
              <span>Giao diện Sáng</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              aria-pressed={theme === "dark"}
              className={cn(
                "min-h-11 flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-colors active:scale-95 cursor-pointer",
                theme === "dark"
                  ? "bg-primary text-on-primary border-primary shadow-xs"
                  : "bg-surface text-on-surface border-outline-variant/60 hover:bg-surface-container"
              )}
            >
              <Moon className="w-4 h-4" />
              <span>Giao diện Tối</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              handleNavigate();
              navigate("/settings?tab=appearance");
            }}
            className="w-full min-h-11 flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-outline-variant/60 bg-surface-container-low text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-primary" />
              Tuỳ chỉnh màu chủ đạo & hiển thị
            </span>
            <ChevronRight className="w-4 h-4 text-on-surface-variant" />
          </button>
        </section>

        {/* Nút Đăng xuất */}
        <div className="pt-2">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-11 flex items-center justify-center gap-2 p-3 rounded-2xl bg-error-container/50 text-error hover:bg-error-container/80 font-bold text-xs transition-colors cursor-pointer active:scale-98 border border-error/20"
          >
            <LogOut className="w-4 h-4" />
            <span>Đăng xuất tài khoản</span>
          </button>
        </div>
      </div>
    </MobileBottomSheet>
  );
}
