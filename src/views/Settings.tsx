import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building,
  Calendar,
  Key,
  User,
  MessageSquare,
  Palette,
} from "lucide-react";
import { cn } from "../lib/utils";
import { api } from "../lib/api";
import { toast } from "../stores/toastStore";
import { useAuthStore } from "../stores/authStore";
import { useAppStore } from "../stores/appStore";
import type { SchoolRow, AcademicYearRow } from "../types";

// Import sub-components
import { SchoolSettingsTab } from "../components/settings/SchoolSettingsTab";
import { YearsSettingsTab } from "../components/settings/YearsSettingsTab";
import { SecuritySettingsTab } from "../components/settings/SecuritySettingsTab";
import { ZaloSettingsTab } from "../components/settings/ZaloSettingsTab";
import { ProfileSettingsTab } from "../components/settings/ProfileSettingsTab";
import { AppearanceSettingsTab } from "../components/settings/AppearanceSettingsTab";

type SettingsTabId =
  | "school"
  | "profile"
  | "appearance"
  | "years"
  | "zalo"
  | "security";

const ADMIN_TABS = new Set<SettingsTabId>(["school", "years", "zalo"]);
const VALID_TABS = new Set<SettingsTabId>([
  "school",
  "profile",
  "appearance",
  "years",
  "zalo",
  "security",
]);

function resolveAllowedTab(
  requested: string | null,
  isAdmin: boolean
): SettingsTabId {
  if (requested && VALID_TABS.has(requested as SettingsTabId)) {
    const tab = requested as SettingsTabId;
    if (!ADMIN_TABS.has(tab) || isAdmin) {
      return tab;
    }
  }
  return isAdmin ? "school" : "profile";
}

export function Settings() {
  const queryClient = useQueryClient();
  const { user, setUser } = useAuthStore();
  const setSelectedAcademicYearId = useAppStore(
    (state) => state.setSelectedAcademicYearId
  );
  const isAdmin = user?.role === "admin";

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<SettingsTabId>(() =>
    resolveAllowedTab(requestedTab, isAdmin)
  );

  // Sync active tab when URL ?tab= changes (e.g. clicking Topbar user menu while already on /settings)
  useEffect(() => {
    setActiveTab(resolveAllowedTab(requestedTab, isAdmin));
  }, [requestedTab, isAdmin]);

  const handleSelectTab = (tab: SettingsTabId) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  // 1. Fetch School Info (admin only)
  const { data: schoolData, isLoading: isLoadingSchool } = useQuery({
    queryKey: ["school-details"],
    queryFn: async () => {
      const res = await api.getAll<SchoolRow>("schools", {
        page: 1,
        pageSize: 1,
      });
      return res.data?.data?.[0] || null;
    },
    enabled: isAdmin,
  });

  // 2. Fetch Academic Years (admin only)
  const { data: yearsResponse, isLoading: isLoadingYears } = useQuery({
    queryKey: ["academic-years-settings"],
    queryFn: () =>
      api.getAll<AcademicYearRow>("academic_years", {
        page: 1,
        pageSize: 100,
        sortBy: "start_date",
        sortOrder: "desc",
      }),
    enabled: isAdmin,
  });
  const academicYears = (yearsResponse?.data?.data as AcademicYearRow[]) || [];

  const handleSetCurrentYear = async (year: AcademicYearRow) => {
    try {
      toast.info("Đang chuyển đổi năm học...");

      for (const y of academicYears) {
        if (y.is_current) {
          await api.update("academic_years", y.id, { is_current: false });
        }
      }

      const res = await api.update("academic_years", year.id, {
        is_current: true,
        updated_at: new Date().toISOString(),
      });
      if (res.error) throw new Error(res.error);

      setSelectedAcademicYearId(year.id);

      toast.success(`Đã chuyển sang năm học ${year.name} thành công!`);
      queryClient.invalidateQueries({ queryKey: ["academic-years-settings"] });
      queryClient.invalidateQueries({ queryKey: ["academic-years-topbar"] });
      queryClient.invalidateQueries({ queryKey: ["classes-list"] });
      queryClient.invalidateQueries({ queryKey: ["classes-summary"] });
    } catch {
      toast.error("Lỗi", "Không thể cấu hình năm học mặc định");
    }
  };

  const tabItems: {
    id: SettingsTabId;
    label: string;
    icon: typeof Building;
    adminOnly?: boolean;
  }[] = [
    { id: "school", label: "Thông tin trường học", icon: Building, adminOnly: true },
    { id: "profile", label: "Hồ sơ cá nhân", icon: User },
    { id: "appearance", label: "Giao diện & Hiển thị", icon: Palette },
    { id: "years", label: "Cấu hình năm học", icon: Calendar, adminOnly: true },
    { id: "zalo", label: "Cấu hình Zalo OA", icon: MessageSquare, adminOnly: true },
    { id: "security", label: "Bảo mật tài khoản", icon: Key },
  ];

  const visibleTabs = tabItems.filter((t) => !t.adminOnly || isAdmin);

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div>
        <h1 className="text-2xl font-bold italic font-playfair tracking-tight text-on-surface">
          Cài Đặt Hệ Thống
        </h1>
        <p className="text-sm text-on-surface-variant mt-0.5">
          Quản lý hồ sơ cá nhân, giao diện hiển thị, bảo mật tài khoản và cấu hình nhà trường.
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Danh mục cài đặt"
          className="w-full lg:w-64 shrink-0 bg-surface border border-outline-variant/40 rounded-3xl p-3.5 flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible"
        >
          {visibleTabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => handleSelectTab(id)}
              className={cn(
                "min-h-11 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap lg:w-full",
                activeTab === id
                  ? "bg-primary text-on-primary shadow-sm"
                  : "text-on-surface-variant hover:bg-surface-container"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </button>
          ))}
        </div>

        {/* Tab content area */}
        <div
          role="tabpanel"
          className="flex-1 bg-surface border border-outline-variant/40 rounded-3xl p-5 md:p-6 shadow-sm"
        >
          {activeTab === "school" && isAdmin && (
            <SchoolSettingsTab
              schoolData={schoolData}
              isLoadingSchool={isLoadingSchool}
            />
          )}

          {activeTab === "profile" && (
            <ProfileSettingsTab user={user} setUser={setUser} />
          )}

          {activeTab === "appearance" && <AppearanceSettingsTab />}

          {activeTab === "years" && isAdmin && (
            <YearsSettingsTab
              schoolData={schoolData}
              academicYears={academicYears}
              isLoadingYears={isLoadingYears}
              handleSetCurrentYear={handleSetCurrentYear}
            />
          )}

          {activeTab === "security" && <SecuritySettingsTab />}

          {activeTab === "zalo" && isAdmin && (
            <ZaloSettingsTab
              schoolData={schoolData}
              isLoadingSchool={isLoadingSchool}
            />
          )}
        </div>
      </div>
    </div>
  );
}
export default Settings;
