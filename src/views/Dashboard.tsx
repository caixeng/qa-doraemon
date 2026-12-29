import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Users,
  UserCheck,
  Clock,
  Calendar,
  User,
  ArrowRight,
} from "lucide-react";
import { cn } from "../lib/utils";
import { supabase } from "../lib/supabase";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  Skeleton,
  PageHeader,
  Badge,
  ErrorState,
} from "../components/ui";
import { useSlidePanel } from "../context/SlidePanelContext";
import { StudentDetailPanel } from "../components/details/StudentDetailPanel";
import { useAppStore } from "../stores/appStore";
import { getGradeName } from "../lib/formatters";

const GRADE_KEYS = ["nha_tre", "mam", "choi", "la"] as const;
type GradeKey = (typeof GRADE_KEYS)[number];

export function Dashboard() {
  const navigate = useNavigate();
  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");
  const selectedAcademicYearId = useAppStore((s) => s.selectedAcademicYearId);

  // Fetch student totals by status, grade distribution and new registrations
  const {
    data: stats,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["dashboard-stats-v3", todayStr, selectedAcademicYearId],
    queryFn: async () => {
      // Optional current academic year name for classifying waiting vs future year
      let currentYearName: string | null = null;
      if (selectedAcademicYearId) {
        const { data: yearRow } = await supabase
          .from("academic_years")
          .select("name")
          .eq("id", selectedAcademicYearId)
          .maybeSingle();
        currentYearName = (yearRow as { name?: string } | null)?.name ?? null;
      }

      const [
        activeRes,
        registeredRes,
        graduatedRes,
        waitingRes,
        newRegRes,
      ] = await Promise.all([
        supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .eq("is_active", true)
          .eq("status", "active"),
        supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .eq("is_active", true)
          .eq("status", "registered"),
        supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .eq("is_active", true)
          .eq("status", "graduated"),
        supabase
          .from("students")
          .select("date_of_birth, target_school_year")
          .eq("is_active", true)
          .eq("status", "waiting"),
        supabase
          .from("students")
          .select(
            "id, full_name, registration_date, priority_status, created_at, guardians(phone, is_primary)"
          )
          .eq("is_active", true)
          .in("status", ["waiting", "registered"])
          .order("registration_date", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

      if (activeRes.error) throw activeRes.error;
      if (registeredRes.error) throw registeredRes.error;
      if (graduatedRes.error) throw graduatedRes.error;
      if (waitingRes.error) throw waitingRes.error;
      if (newRegRes.error) throw newRegRes.error;

      let waitingCount = 0;
      let futureCount = 0;
      const currentCalendarYear = today.getFullYear();

      (waitingRes.data || []).forEach((student: any) => {
        const targetYear = student.target_school_year as string | null;
        if (targetYear && currentYearName) {
          if (targetYear > currentYearName) {
            futureCount++;
            return;
          }
        } else if (targetYear) {
          const startYear = parseInt(targetYear.split("-")[0], 10);
          if (!Number.isNaN(startYear) && startYear > currentCalendarYear) {
            futureCount++;
            return;
          }
        }
        waitingCount++;
      });

      const counts = {
        active: activeRes.count ?? 0,
        registered: registeredRes.count ?? 0,
        waiting: waitingCount,
        future: futureCount,
        graduated: graduatedRes.count ?? 0,
      };

      // Fetch active students grouped by actual grade_level in the selected academic year
      let classQuery = supabase
        .from("students")
        .select("id, gender, classes!inner(name, grade_level, academic_year_id)")
        .eq("is_active", true)
        .eq("status", "active");

      if (selectedAcademicYearId) {
        classQuery = classQuery.eq(
          "classes.academic_year_id",
          selectedAcademicYearId
        );
      }

      const { data: classStats, error: classStatsError } = await classQuery;
      if (classStatsError) throw classStatsError;

      const gradeCounts: Record<
        GradeKey,
        { total: number; male: number; female: number }
      > = {
        nha_tre: { total: 0, male: 0, female: 0 },
        mam: { total: 0, male: 0, female: 0 },
        choi: { total: 0, male: 0, female: 0 },
        la: { total: 0, male: 0, female: 0 },
      };

      (classStats || []).forEach((s: any) => {
        const rawLevel = s.classes?.grade_level as string | undefined;
        if (rawLevel && rawLevel in gradeCounts) {
          const key = rawLevel as GradeKey;
          gradeCounts[key].total++;
          if (s.gender === "male") gradeCounts[key].male++;
          else if (s.gender === "female") gradeCounts[key].female++;
        }
      });

      return {
        counts,
        gradeCounts,
        newRegistrations: newRegRes.data ?? [],
      };
    },
  });

  const { openPanel } = useSlidePanel();
  const queryClient = useQueryClient();

  // Fetch classes list for student details panel
  const { data: classesListResponse } = useQuery({
    queryKey: ["classes-list", selectedAcademicYearId],
    queryFn: async () => {
      let query = supabase.from("classes").select("*").order("name");
      if (selectedAcademicYearId) {
        query = query.eq("academic_year_id", selectedAcademicYearId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
  const classesList = classesListResponse ?? [];

  const handleOpenDetail = (studentId: string) => {
    openPanel({
      title: "Hồ sơ chi tiết học sinh",
      icon: <User size={14} />,
      width: 768,
      component: (
        <StudentDetailPanel
          studentId={studentId}
          classesList={classesList}
          onDeleteSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["dashboard-stats-v3"] });
          }}
        />
      ),
    });
  };

  const counts = stats?.counts ?? {
    active: 0,
    registered: 0,
    waiting: 0,
    future: 0,
    graduated: 0,
  };

  const gradeCounts = stats?.gradeCounts ?? {
    nha_tre: { total: 0, male: 0, female: 0 },
    mam: { total: 0, male: 0, female: 0 },
    choi: { total: 0, male: 0, female: 0 },
    la: { total: 0, male: 0, female: 0 },
  };

  const totalByGrade = GRADE_KEYS.reduce(
    (sum, key) => sum + gradeCounts[key].total,
    0
  );

  const maxVal = Math.max(
    ...GRADE_KEYS.map((key) => gradeCounts[key].total),
    10
  );
  const yMax = Math.ceil(maxVal / 10) * 10;

  const yIntervals = [
    yMax,
    Math.round(yMax * 0.75),
    Math.round(yMax * 0.5),
    Math.round(yMax * 0.25),
    0,
  ];

  const chartBars = GRADE_KEYS.map((key) => ({
    key,
    label: getGradeName(key),
    value: gradeCounts[key].total,
    percent: yMax > 0 ? Math.round((gradeCounts[key].total / yMax) * 100) : 0,
  }));

  const formatRegDate = (student: any) => {
    const dateStr = student.registration_date || student.created_at;
    if (!dateStr) return "—";
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return "—";
    }
  };

  const getPrimaryPhone = (guardians: any) => {
    if (!guardians || !Array.isArray(guardians) || guardians.length === 0)
      return "—";
    const primary = guardians.find((g: any) => g.is_primary);
    return primary?.phone || guardians[0]?.phone || "—";
  };

  if (isLoading) {
    return (
      <div className="animate-in fade-in duration-300 max-w-[1400px] mx-auto pb-12">
        <div className="mb-8">
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-5 w-48" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="col-span-1">
              <Skeleton className="h-32 rounded-2xl" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 lg:col-span-8">
            <Skeleton className="h-96 rounded-[32px]" />
          </div>
          <div className="col-span-12 lg:col-span-4">
            <Skeleton className="h-96 rounded-[32px]" />
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-[1400px] mx-auto pb-12 space-y-6">
        <PageHeader
          title="Tổng quan hôm nay"
          subtitle="Theo dõi nhanh sĩ số, hồ sơ tuyển sinh và cơ cấu học sinh theo khối lớp."
          badge={
            <Badge variant="neutral">
              {format(today, "eeee, dd/MM/yyyy", { locale: vi })}
            </Badge>
          }
        />
        <ErrorState onRetry={refetch} />
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-300 max-w-[1400px] mx-auto pb-32 md:pb-12 pt-2 md:pt-0 space-y-6">
      <PageHeader
        title="Tổng quan hôm nay"
        subtitle="Theo dõi nhanh sĩ số, hồ sơ tuyển sinh và cơ cấu học sinh theo khối lớp."
        badge={
          <Badge variant="neutral">
            {format(today, "eeee, dd/MM/yyyy", { locale: vi })}
          </Badge>
        }
      />

      {/* KPI Cards Grid — mỗi card bấm được, dẫn tới tab tương ứng ở Học sinh */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
        {[
          {
            label: "Đang học",
            value: counts.active,
            unit: "trẻ",
            status: "active",
            statusLabel: "Chính thức",
            icon: <Users className="w-4 h-4" aria-hidden="true" />,
            numberClass: "text-on-surface",
            iconClass: "bg-primary/10 text-primary",
            footerClass: "text-primary",
          },
          {
            label: "Đã ghi danh",
            value: counts.registered,
            unit: "trẻ",
            status: "registered",
            statusLabel: "Đã nhập học",
            icon: <UserCheck className="w-4 h-4" aria-hidden="true" />,
            numberClass: "text-indigo-600 dark:text-indigo-400",
            iconClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
            footerClass: "text-indigo-600 dark:text-indigo-400",
          },
          {
            label: "Hồ sơ chờ",
            value: counts.waiting,
            unit: "hồ sơ",
            status: "waiting",
            statusLabel: "Chờ xếp lớp",
            icon: <Clock className="w-4 h-4" aria-hidden="true" />,
            numberClass: "text-amber-600 dark:text-amber-400",
            iconClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
            footerClass: "text-amber-600 dark:text-amber-400",
          },
          {
            label: "Đăng ký năm tới",
            value: counts.future,
            unit: "hồ sơ",
            status: "future",
            statusLabel: "Tuyển sinh mới",
            icon: <Calendar className="w-4 h-4" aria-hidden="true" />,
            numberClass: "text-emerald-600 dark:text-emerald-400",
            iconClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
            footerClass: "text-emerald-600 dark:text-emerald-400",
          },
        ].map((card) => (
          <button
            key={card.status}
            type="button"
            onClick={() => navigate(`/students?status=${card.status}`)}
            aria-label={`${card.label}: ${card.value} ${card.unit} — xem danh sách`}
            className="col-span-1 text-left bg-surface-container-lowest border border-outline-variant/30 rounded-2xl p-3 md:p-5 shadow-xs relative overflow-hidden flex flex-col justify-between min-h-[88px] md:min-h-[120px] cursor-pointer group hover:border-primary/40 hover:shadow-md transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div className="flex justify-between items-start w-full">
              <div className="space-y-1">
                <p className="text-[12px] uppercase tracking-wider font-extrabold text-on-surface-variant">
                  {card.label}
                </p>
                <div className="flex items-baseline gap-1 mt-1">
                  <span
                    className={cn(
                      "text-[18px] md:text-[24px] font-extrabold font-inter tabular-nums tracking-tight",
                      card.numberClass
                    )}
                  >
                    {card.value}
                  </span>
                  <span className="text-[12px] text-on-surface-variant font-semibold">
                    {card.unit}
                  </span>
                </div>
              </div>
              <div
                className={cn(
                  "w-8.5 h-8.5 rounded-xl flex items-center justify-center shrink-0",
                  card.iconClass
                )}
              >
                {card.icon}
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-outline-variant/20 flex items-center justify-between text-[12px] w-full">
              <span className={cn("font-extrabold", card.footerClass)}>
                {card.statusLabel}
              </span>
              <span className="text-on-surface-variant font-semibold flex items-center gap-1 group-hover:text-primary transition-colors">
                Xem <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </span>
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-3 md:gap-6">
        {/* Grade Distribution Chart Section */}
        <div className="col-span-12 lg:col-span-8 bg-surface-container-lowest border border-outline-variant/35 rounded-2xl md:rounded-[32px] p-4 md:p-6 shadow-sm flex flex-col justify-start gap-4">
          <div className="flex justify-between items-center">
            <h2 className="text-[16px] md:text-[18px] font-bold font-inter text-on-surface">
              Phân bổ học sinh theo Khối lớp
            </h2>
            <span className="text-xs font-semibold text-on-surface-variant font-inter tabular-nums">
              Tổng: {totalByGrade} trẻ
            </span>
          </div>

          {/* Custom Bar Chart View */}
          <div className="h-44 md:h-56 flex items-end justify-between gap-3 md:gap-6 pb-2 border-b border-outline-variant/30 relative select-none pl-10 md:pl-12 pr-4 mt-2">
            {/* Y Axis Labels */}
            <div className="absolute left-0 top-0 bottom-2 flex flex-col justify-between text-[12px] text-on-surface-variant/80 w-8 text-right pr-2 font-bold font-mono tabular-nums select-none">
              {yIntervals.map((val, idx) => (
                <span key={idx}>{val}</span>
              ))}
            </div>
            <div className="absolute left-12 top-0 bottom-2 w-px bg-outline-variant/40 z-0" />

            {/* Grid Lines */}
            <div className="absolute left-12 right-4 top-0 bottom-2 flex flex-col justify-between z-0 pointer-events-none">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="w-full border-t border-dashed border-outline-variant/50"
                />
              ))}
            </div>

            {/* Bars */}
            {chartBars.map((bar) => (
              <div
                key={bar.key}
                className="w-1/4 flex flex-col items-center justify-end z-10 group h-full relative"
              >
                <div
                  className={cn(
                    "w-12 sm:w-16 rounded-t-xl relative transition-colors duration-200 shadow-xs",
                    bar.value > 0
                      ? "bg-primary hover:bg-primary/90"
                      : "bg-transparent border border-dashed border-outline-variant/50"
                  )}
                  style={{ height: `${Math.max(bar.percent, 4)}%` }}
                >
                  {bar.value > 0 && (
                    <span className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 text-[12px] font-extrabold text-primary font-inter tabular-nums select-none whitespace-nowrap">
                      {bar.value} trẻ
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-between text-[12px] text-on-surface-variant pl-10 md:pl-12 pr-4 shrink-0 mt-1">
            {chartBars.map((bar) => (
              <div key={bar.key} className="w-1/4 flex flex-col items-center">
                <span className="font-extrabold text-on-surface-variant/90 text-[12px] text-center">
                  {bar.label}
                </span>
              </div>
            ))}
          </div>

          {/* Detailed Data Table */}
          <div className="mt-4 border border-outline-variant/30 rounded-2xl overflow-x-auto bg-surface-container-low/10">
            <table className="w-full text-left border-collapse text-[13px] min-w-[420px]">
              <thead>
                <tr className="bg-surface-container-low/40 border-b border-outline-variant/30 font-extrabold text-on-surface-variant/80 uppercase tracking-wider text-[12px]">
                  <th className="p-3 pl-5" scope="col">
                    Khối lớp
                  </th>
                  <th className="p-3 text-center" scope="col">
                    Tổng sĩ số
                  </th>
                  <th className="p-3 text-center text-primary" scope="col">
                    Nam (Bé trai)
                  </th>
                  <th
                    className="p-3 text-center text-pink-600 dark:text-pink-400"
                    scope="col"
                  >
                    Nữ (Bé gái)
                  </th>
                  <th className="p-3 text-center" scope="col">
                    Tỷ lệ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20">
                {GRADE_KEYS.map((key) => {
                  const data = gradeCounts[key];
                  const pct =
                    totalByGrade > 0
                      ? Math.round((data.total / totalByGrade) * 100)
                      : 0;
                  return (
                    <tr
                      key={key}
                      className="hover:bg-surface-container-low/20 transition-colors font-semibold text-on-surface"
                    >
                      <td className="p-3 pl-5 font-bold">{getGradeName(key)}</td>
                      <td className="p-3 text-center font-inter tabular-nums text-[14px]">
                        {data.total} trẻ
                      </td>
                      <td className="p-3 text-center text-primary font-inter tabular-nums">
                        {data.male}
                      </td>
                      <td className="p-3 text-center text-pink-600 dark:text-pink-400 font-inter tabular-nums">
                        {data.female}
                      </td>
                      <td className="p-3 text-center text-on-surface-variant font-inter tabular-nums">
                        {pct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* New Registrations Column */}
        <div className="col-span-12 lg:col-span-4 flex flex-col">
          <div className="bg-surface-container-lowest border border-outline-variant/35 rounded-2xl md:rounded-[32px] p-4 md:p-6 shadow-sm flex flex-col h-full justify-between">
            <div>
              <h2 className="text-[16px] md:text-[18px] font-bold font-inter text-on-surface mb-4">
                Đăng ký mới gần đây
              </h2>
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {stats?.newRegistrations.map((student: any) => (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => handleOpenDetail(student.id)}
                    className="w-full text-left bg-surface-container/60 hover:bg-surface-container-high/60 rounded-2xl p-4 border border-outline-variant/40 hover:border-primary/40 transition-colors duration-200 cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-on-surface leading-tight font-inter truncate">
                          {student.full_name}
                        </p>
                        <p className="text-[12px] text-on-surface-variant mt-1 font-semibold tabular-nums">
                          SĐT: {getPrimaryPhone(student.guardians)}
                        </p>
                        <p className="text-[12px] text-on-surface-variant/70 mt-1 font-mono tabular-nums">
                          Đăng ký: {formatRegDate(student)}
                        </p>
                      </div>
                      {student.priority_status &&
                        student.priority_status !== "none" && (
                          <Badge variant="warning" size="sm">
                            Ưu tiên
                          </Badge>
                        )}
                    </div>
                  </button>
                ))}
                {(!stats?.newRegistrations ||
                  stats.newRegistrations.length === 0) && (
                  <div className="text-center py-12 text-on-surface-variant/70 italic text-xs font-semibold">
                    Chưa có hồ sơ tuyển sinh mới đăng ký.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
