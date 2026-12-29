import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building,
  Calendar,
  Key,
  User,
  MessageSquare,
  Palette,
  Settings as SettingsIcon,
} from "lucide-react";
import { cn } from "../lib/utils";
import { api } from "../lib/api";
import { toast } from "../stores/toastStore";
import { useAuthStore } from "../stores/authStore";
import { useAppStore } from "../stores/appStore";
import { PageHeader, ErrorState } from "../components/ui";
import type { SchoolRow, AcademicYearRow } from "../types";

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
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setActiveTab(resolveAllowedTab(requestedTab, isAdmin));
  }, [requestedTab, isAdmin]);

  const handleSelectTab = (tab: SettingsTabId) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const {
    data: schoolData,
    isLoading: isLoadingSchool,
    isError: isErrorSchool,
    refetch: refetchSchool,
  } = useQuery({
    queryKey: ["school-details"],
    queryFn: async () => {
      const res = await api.getAll<SchoolRow>("schools", {
        page: 1,
        pageSize: 1,
      });
      if (res.error) throw new Error(res.error);
      return res.data?.data?.[0] || null;
    },
    enabled: isAdmin,
  });

  const {
    data: yearsResponse,
    isLoading: isLoadingYears,
    isError: isErrorYears,
    refetch: refetchYears,
  } = useQuery({
    queryKey: ["academic-years-settings"],
    queryFn: async () => {
      const res = await api.getAll<AcademicYearRow>("academic_years", {
        page: 1,
        pageSize: 100,
        sortBy: "start_date",
        sortOrder: "desc",
      });
      if (res.error) throw new Error(res.error);
      return res;
    },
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
    {
      id: "school",
      label: "Thông tin trường học",
      icon: Building,
      adminOnly: true,
    },
    { id: "profile", label: "Hồ sơ cá nhân", icon: User },
    { id: "appearance", label: "Giao diện & Hiển thị", icon: Palette },
    {
      id: "years",
      label: "Cấu hình năm học",
      icon: Calendar,
      adminOnly: true,
    },
    {
      id: "zalo",
      label: "Cấu hình Zalo OA",
      icon: MessageSquare,
      adminOnly: true,
    },
    { id: "security", label: "Bảo mật tài khoản", icon: Key },
  ];

  const visibleTabs = tabItems.filter((t) => !t.adminOnly || isAdmin);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      nextIdx = (index + 1) % visibleTabs.length;
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      nextIdx = (index - 1 + visibleTabs.length) % visibleTabs.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = visibleTabs.length - 1;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      const target = visibleTabs[nextIdx];
      tabButtonRefs.current[nextIdx]?.focus();
      handleSelectTab(target.id);
    }
  };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-24 md:pb-12">
      <PageHeader
        title="Cài Đặt Hệ Thống"
        subtitle="Quản lý hồ sơ cá nhân, giao diện hiển thị, bảo mật tài khoản và cấu hình nhà trường."
        icon={<SettingsIcon className="w-5 h-5" />}
      />

      <div className="flex flex-col lg:flex-row gap-6">
        <div
          role="tablist"
          aria-label="Danh mục cài đặt"
          className="w-full lg:w-64 shrink-0 bg-surface border border-outline-variant/40 rounded-3xl p-3.5 flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible"
        >
          {visibleTabs.map(({ id, label, icon: Icon }, index) => {
            const isSelected = activeTab === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabButtonRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => handleSelectTab(id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={cn(
                  "min-h-11 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap lg:w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  isSelected
                    ? "bg-primary text-on-primary shadow-sm"
                    : "text-on-surface-variant hover:bg-surface-container"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          className="flex-1 bg-surface border border-outline-variant/40 rounded-3xl p-5 md:p-6 shadow-sm"
        >
          {activeTab === "school" && isAdmin && (
            isErrorSchool ? (
              <ErrorState onRetry={refetchSchool} />
            ) : (
              <SchoolSettingsTab
                schoolData={schoolData}
                isLoadingSchool={isLoadingSchool}
              />
            )
          )}

          {activeTab === "profile" && (
            <ProfileSettingsTab user={user} setUser={setUser} />
          )}

          {activeTab === "appearance" && <AppearanceSettingsTab />}

          {activeTab === "years" && isAdmin && (
            isErrorYears ? (
              <ErrorState onRetry={refetchYears} />
            ) : (
              <YearsSettingsTab
                schoolData={schoolData}
                academicYears={academicYears}
                isLoadingYears={isLoadingYears}
                handleSetCurrentYear={handleSetCurrentYear}
              />
            )
          )}

          {activeTab === "security" && <SecuritySettingsTab />}

          {activeTab === "zalo" && isAdmin && (
            isErrorSchool ? (
              <ErrorState onRetry={refetchSchool} />
            ) : (
              <ZaloSettingsTab
                schoolData={schoolData}
                isLoadingSchool={isLoadingSchool}
              />
            )
          )}
        </div>
      </div>
    </div>
  );
}
export default Settings;
