import {
  LayoutDashboard,
  Users,
  BookOpen,
  GraduationCap,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  UtensilsCrossed,
  HeartPulse,
  Bell,
  Settings,
  Award,
  BarChart3,
  Shield,
  Baby,
  CalendarRange,
  type LucideIcon,
} from "lucide-react";

export type UserRole = "admin" | "teacher" | "staff" | "parent";

export const SIDEBAR_COLLAPSED_WIDTH = 72;
export const SIDEBAR_EXPANDED_WIDTH = 280;

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  roles?: UserRole[];
}

export interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

const STAFF_ROLES: UserRole[] = ["admin", "teacher", "staff"];

export const mainNavItems: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: STAFF_ROLES },
  { to: "/students", label: "Học Sinh", icon: Users, roles: STAFF_ROLES },
  { to: "/classes", label: "Lớp Học", icon: BookOpen, roles: STAFF_ROLES },
  { to: "/attendance", label: "Điểm Danh", icon: ClipboardCheck, roles: ["admin", "teacher"] },
  { to: "/health", label: "Sức Khỏe", icon: HeartPulse, roles: ["admin", "teacher"] },
  { to: "/evaluations", label: "Đánh Giá", icon: Award, roles: ["admin", "teacher"] },
  { to: "/guardian", label: "Cổng PH", icon: Baby, roles: ["parent"] },
  { to: "/weekly-plans", label: "Kế Hoạch Tuần", icon: CalendarRange, roles: STAFF_ROLES },
  { to: "/nutrition", label: "Dinh Dưỡng", icon: UtensilsCrossed, roles: STAFF_ROLES },
  { to: "/teachers", label: "Giáo Viên", icon: GraduationCap, roles: ["admin"] },
  { to: "/teacher-attendance", label: "Điểm Danh GV", icon: ClipboardList, roles: ["admin"] },
  { to: "/finance", label: "Tài Chính", icon: CreditCard, roles: ["admin"] },
  { to: "/reports", label: "Báo Cáo", icon: BarChart3, roles: ["admin"] },
  { to: "/audit-log", label: "Nhật Ký", icon: Shield, roles: ["admin"] },
];

export const bottomNavItems: NavItem[] = [
  { to: "/notifications", label: "Thông Báo", icon: Bell },
  { to: "/settings", label: "Cài Đặt", icon: Settings },
];

const byRoute = (route: string) => mainNavItems.find((i) => i.to === route)!;

/** Phân nhóm menu chính cho Desktop Sidebar (giảm tải nhận thức từ 13 dòng phẳng -> 3 cụm nghiệp vụ) */
export const navGroups: NavGroup[] = [
  {
    id: "children",
    title: "Học tập & Trẻ em",
    items: [
      byRoute("/"),
      byRoute("/students"),
      byRoute("/classes"),
      byRoute("/attendance"),
      byRoute("/health"),
      byRoute("/evaluations"),
      byRoute("/guardian"),
    ],
  },
  {
    id: "curriculum",
    title: "Giảng dạy & Dinh dưỡng",
    items: [
      byRoute("/weekly-plans"),
      byRoute("/nutrition"),
    ],
  },
  {
    id: "operations",
    title: "Nhân sự & Quản trị",
    items: [
      byRoute("/teachers"),
      byRoute("/teacher-attendance"),
      byRoute("/finance"),
      byRoute("/reports"),
      byRoute("/audit-log"),
    ],
  },
];

/** Các role có thao tác nhanh trên nút (+) FAB di động */
export function hasMobileQuickActions(role: UserRole | undefined): boolean {
  return role === "admin" || role === "teacher";
}

/** Routes shown as fixed tabs in the mobile bottom nav bar, in order. */
export const mobileTabRoutes = ["/", "/students", "/attendance", "/notifications"];

function itemsForRole(role: UserRole | undefined): NavItem[] {
  return [...mainNavItems, ...bottomNavItems].filter(
    (item) => !item.roles || (role && item.roles.includes(role))
  );
}

/** Fixed tabs shown in the mobile bottom nav bar per role */
export function getMobileTabItems(role: UserRole | undefined): NavItem[] {
  const available = itemsForRole(role);
  const preferredRoutes =
    role === "parent"
      ? ["/guardian", "/notifications", "/settings"]
      : role === "staff"
      ? ["/", "/students", "/classes", "/notifications"]
      : mobileTabRoutes;

  const preferred = preferredRoutes
    .map((route) => available.find((item) => item.to === route))
    .filter((item): item is NavItem => Boolean(item));
  const remaining = available.filter((item) => !preferred.includes(item));
  return [...preferred, ...remaining].slice(0, 4);
}

/** Remaining nav items not already shown in the mobile bottom tab bar */
export function getMobileMoreItems(role: UserRole | undefined): NavItem[] {
  const available = itemsForRole(role);
  const tabItems = getMobileTabItems(role);
  return available.filter((item) => !tabItems.includes(item));
}
