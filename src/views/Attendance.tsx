import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutGrid,
  Table as TableIcon,
  ArrowLeft,
  ClipboardCheck,
} from "lucide-react";
import { cn } from "../lib/utils";
import { api } from "../lib/api";
import {
  DatePicker,
  EmptyState,
  ErrorState,
  PageHeader,
} from "../components/ui";
import { StudentRollCallWorkspace } from "../components/attendance/StudentRollCallWorkspace";
import { useAuthStore } from "../stores/authStore";
import { format } from "date-fns";
import { useClassesList } from "../hooks/useClassesList";
import type {
  AttendanceRow,
  StudentRow,
  ClassRow,
} from "../types/database";

interface ClassOverview extends ClassRow {
  class_teachers?: {
    teacher_id: string;
    is_homeroom: boolean;
    users: { full_name: string } | null;
  }[];
  students?: { id: string }[];
}

export function Attendance() {
  const user = useAuthStore((state) => state.user);
  const currentUserId = user?.id || null;

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const autoSelectedRef = useRef(false);

  const [viewMode, setViewMode] = useState<"grid" | "table">(() => {
    return (
      (localStorage.getItem("attendance_view_mode") as "grid" | "table") ||
      "grid"
    );
  });

  useEffect(() => {
    localStorage.setItem("attendance_view_mode", viewMode);
  }, [viewMode]);

  const {
    classesList,
    isLoading: isLoadingClasses,
    selectedAcademicYearId,
  } = useClassesList();

  // Fetch classes overview with teacher_id for homeroom auto-select & school-wide dashboard
  const {
    data: classesOverviewResponse,
    isLoading: isLoadingClassesOverview,
    isError: isErrorClassesOverview,
    refetch: refetchClassesOverview,
  } = useQuery({
    queryKey: ["classes-attendance-overview", selectedAcademicYearId],
    queryFn: () =>
      api.getAll<ClassOverview>(
        "classes",
        { page: 1, pageSize: 100, sortBy: "name", sortOrder: "asc" },
        { filters: { academic_year_id: selectedAcademicYearId } },
        "*, class_teachers(teacher_id, is_homeroom, users(full_name)), students(id)"
      ),
    enabled: !!selectedAcademicYearId,
  });
  const classesOverview = classesOverviewResponse?.data?.data || [];

  // Auto-open homeroom/assigned class once on initial visit for teacher role
  useEffect(() => {
    if (
      autoSelectedRef.current ||
      selectedClassId ||
      user?.role !== "teacher" ||
      !user?.id ||
      classesOverview.length === 0
    ) {
      return;
    }

    const homeroomClass = classesOverview.find((cls) =>
      cls.class_teachers?.some(
        (ct) => ct.teacher_id === user.id && ct.is_homeroom
      )
    );
    const assignedClass =
      homeroomClass ||
      classesOverview.find((cls) =>
        cls.class_teachers?.some((ct) => ct.teacher_id === user.id)
      );

    autoSelectedRef.current = true;
    if (assignedClass) {
      setSelectedClassId(assignedClass.id);
    }
  }, [user?.role, user?.id, classesOverview, selectedClassId]);

  const formattedDate = format(selectedDate, "yyyy-MM-dd");

  // Fetch active students in selected class
  const {
    data: studentsResponse,
    isLoading: isLoadingStudents,
    isError: isErrorStudents,
    refetch: refetchStudents,
  } = useQuery({
    queryKey: ["students-attendance", selectedClassId],
    queryFn: () =>
      api.getAll<StudentRow>(
        "students",
        { page: 1, pageSize: 200, sortBy: "full_name", sortOrder: "asc" },
        { filters: { class_id: selectedClassId, status: "active" } }
      ),
    enabled: !!selectedClassId,
  });
  const studentsList = studentsResponse?.data?.data || [];

  // Fetch school-wide attendance records for overview mode
  const {
    data: allAttendanceResponse,
    isLoading: isLoadingAllAttendance,
  } = useQuery({
    queryKey: ["all-attendance-records", formattedDate],
    queryFn: () =>
      api.getAll<AttendanceRow>(
        "attendance",
        { page: 1, pageSize: 2000 },
        { filters: { date: formattedDate } }
      ),
    enabled: !selectedClassId && !!formattedDate,
  });
  const allAttendanceRecords = allAttendanceResponse?.data?.data || [];

  const isDashboardMode = !selectedClassId;

  let totalStudents = 0;
  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let sickOrExcusedCount = 0;

  if (isDashboardMode) {
    classesOverview.forEach((c) => {
      totalStudents += c.students?.length || 0;
    });
    allAttendanceRecords.forEach((rec) => {
      if (rec.status === "present") presentCount++;
      else if (rec.status === "absent") absentCount++;
      else if (rec.status === "late") lateCount++;
      else if (rec.status === "sick" || rec.status === "excused")
        sickOrExcusedCount++;
    });
  }
  const unmarkedCount =
    totalStudents -
    (presentCount + absentCount + lateCount + sickOrExcusedCount);

  const selectedClassName =
    classesList.find((c) => c.id === selectedClassId)?.name || "";

  const isLoadingOverview =
    isLoadingClasses || isLoadingClassesOverview || isLoadingAllAttendance;

  return (
    <div className="animate-in fade-in duration-300 max-w-[1400px] mx-auto pb-32 md:pb-12 pt-2 md:pt-0 space-y-5">
      {!isDashboardMode && (
        <button
          type="button"
          onClick={() => setSelectedClassId("")}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:text-primary/80 transition-colors cursor-pointer bg-primary/10 hover:bg-primary/15 px-3.5 py-2 min-h-10 rounded-xl border border-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Quay lại danh
          sách lớp
        </button>
      )}

      <PageHeader
        title={
          isDashboardMode
            ? "Điểm danh hàng ngày"
            : `Điểm danh lớp ${selectedClassName}`
        }
        subtitle={
          isDashboardMode
            ? "Theo dõi chuyên cần, đi trễ, nghỉ phép, nghỉ ốm và ghi nhận sức khỏe học sinh theo từng lớp."
            : `Cập nhật trạng thái điểm danh và ghi chú sức khỏe cho lớp ${selectedClassName}.`
        }
        icon={<ClipboardCheck className="w-5 h-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isDashboardMode && (
              <select
                aria-label="Chọn lớp điểm danh"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="min-h-11 md:min-h-10 rounded-xl border border-outline-variant bg-surface font-inter text-sm px-3 text-on-surface focus:outline-none focus:border-primary transition-colors cursor-pointer font-semibold"
              >
                {classesList.map((c: ClassRow) => (
                  <option key={c.id} value={c.id}>
                    Lớp {c.name}
                  </option>
                ))}
              </select>
            )}

            <div className="w-40 sm:w-44">
              <DatePicker
                value={selectedDate}
                onChange={(d) => d && setSelectedDate(d)}
                maxDate={format(new Date(), "yyyy-MM-dd")}
              />
            </div>

            {!isDashboardMode && (
              <div className="flex items-center bg-surface-container border border-outline-variant/50 rounded-xl p-1 select-none shrink-0">
                <button
                  type="button"
                  aria-label="Xem dạng lưới"
                  aria-pressed={viewMode === "grid"}
                  onClick={() => setViewMode("grid")}
                  className={cn(
                    "h-9 w-9 flex items-center justify-center rounded-lg transition-colors cursor-pointer",
                    viewMode === "grid"
                      ? "bg-surface text-primary shadow-xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  )}
                  title="Xem dạng lưới"
                >
                  <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Xem dạng bảng"
                  aria-pressed={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                  className={cn(
                    "h-9 w-9 flex items-center justify-center rounded-lg transition-colors cursor-pointer",
                    viewMode === "table"
                      ? "bg-surface text-primary shadow-xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  )}
                  title="Xem dạng bảng"
                >
                  <TableIcon className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        }
      />

      {isDashboardMode ? (
        <>
          {/* School-wide Statistics Strip */}
          <div className="grid grid-cols-3 lg:grid-cols-6 gap-2.5 md:gap-4">
            <div className="px-3.5 py-3 bg-surface rounded-2xl border border-outline-variant/50 flex flex-col justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-on-surface-variant">
                Tổng sĩ số
              </span>
              <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-on-surface mt-1 leading-none">
                {totalStudents}
              </span>
            </div>
            <div className="px-3.5 py-3 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl border border-emerald-200/70 dark:border-emerald-800/40 flex flex-col justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Có mặt
              </span>
              <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-emerald-600 dark:text-emerald-400 mt-1 leading-none">
                {presentCount}
              </span>
            </div>
            <div className="px-3.5 py-3 bg-rose-50/50 dark:bg-rose-950/20 rounded-2xl border border-rose-200/70 dark:border-rose-800/40 flex flex-col justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                Vắng KP
              </span>
              <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-rose-600 dark:text-rose-400 mt-1 leading-none">
                {absentCount}
              </span>
            </div>
            <div className="px-3.5 py-3 bg-amber-50/50 dark:bg-amber-950/20 rounded-2xl border border-amber-200/70 dark:border-amber-800/40 flex flex-col justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Đi trễ
              </span>
              <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-amber-600 dark:text-amber-400 mt-1 leading-none">
                {lateCount}
              </span>
            </div>
            <div className="px-3.5 py-3 bg-sky-50/50 dark:bg-sky-950/20 rounded-2xl border border-sky-200/70 dark:border-sky-800/40 flex flex-col justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                Phép / Ốm
              </span>
              <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-sky-600 dark:text-sky-400 mt-1 leading-none">
                {sickOrExcusedCount}
              </span>
            </div>
            <div className="px-3.5 py-3 bg-surface-container-low rounded-2xl border border-outline-variant/50 flex flex-col justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-on-surface-variant">
                Chưa điểm danh
              </span>
              <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-on-surface-variant mt-1 leading-none">
                {unmarkedCount}
              </span>
            </div>
          </div>

          {isLoadingOverview ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="bg-surface border border-outline-variant/30 rounded-2xl p-5 h-48 animate-pulse"
                />
              ))}
            </div>
          ) : isErrorClassesOverview ? (
            <ErrorState onRetry={refetchClassesOverview} />
          ) : classesOverview.length === 0 ? (
            <EmptyState
              title="Không có lớp học nào"
              description="Không tìm thấy lớp học nào hoạt động trong năm học được chọn."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {classesOverview.map((cls) => {
                const classRecs = allAttendanceRecords.filter(
                  (r) => r.class_id === cls.id
                );
                const total = cls.students?.length || 0;
                const present = classRecs.filter(
                  (r) => r.status === "present"
                ).length;
                const absent = classRecs.filter((r) =>
                  ["absent", "sick", "excused"].includes(r.status)
                ).length;
                const late = classRecs.filter(
                  (r) => r.status === "late"
                ).length;

                let badgeBg =
                  "bg-surface-container text-on-surface-variant border-outline-variant/40";
                let badgeText = "Chưa điểm danh";
                if (classRecs.length > 0) {
                  if (classRecs.length >= total && total > 0) {
                    badgeBg =
                      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/30";
                    badgeText = "Đã hoàn thành";
                  } else {
                    badgeBg =
                      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/30";
                    badgeText = `Đang điểm danh (${classRecs.length}/${total})`;
                  }
                }

                const homeroomTeacher =
                  cls.class_teachers?.find((ct) => ct.is_homeroom)?.users
                    ?.full_name || "Chưa phân công";
                const progressPct =
                  total > 0 ? Math.round((classRecs.length / total) * 100) : 0;

                return (
                  <div
                    key={cls.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedClassId(cls.id)}
                    onKeyDown={(e) => {
                      if (
                        e.target === e.currentTarget &&
                        (e.key === "Enter" || e.key === " ")
                      ) {
                        e.preventDefault();
                        setSelectedClassId(cls.id);
                      }
                    }}
                    className="bg-surface border border-outline-variant/40 rounded-2xl p-5 hover:shadow-md hover:border-primary/40 transition-colors cursor-pointer flex flex-col justify-between min-h-[192px] group shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-[16px] font-bold text-on-surface font-inter group-hover:text-primary transition-colors">
                            Lớp {cls.name}
                          </h3>
                          <p className="text-[12px] text-on-surface-variant font-medium mt-0.5">
                            GVCN:{" "}
                            <span className="font-semibold text-on-surface">
                              {homeroomTeacher}
                            </span>
                          </p>
                        </div>

                        <span
                          className={cn(
                            "inline-flex items-center px-2 py-0.5 rounded text-[11.5px] font-bold border uppercase tracking-wider shrink-0",
                            badgeBg
                          )}
                        >
                          {badgeText}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-2 mt-4 select-none">
                        <div className="bg-surface-container-low p-2 rounded-xl text-center border border-outline-variant/20">
                          <p className="text-[11px] text-on-surface-variant font-bold uppercase">
                            Sĩ số
                          </p>
                          <p className="text-sm font-black font-inter tabular-nums text-on-surface mt-0.5">
                            {total}
                          </p>
                        </div>
                        <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-2 rounded-xl text-center border border-emerald-200/30">
                          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                            Có mặt
                          </p>
                          <p className="text-sm font-black font-inter tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                            {present}
                          </p>
                        </div>
                        <div className="bg-rose-50/50 dark:bg-rose-950/20 p-2 rounded-xl text-center border border-rose-200/30">
                          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-bold uppercase">
                            Vắng
                          </p>
                          <p className="text-sm font-black font-inter tabular-nums text-rose-600 dark:text-rose-400 mt-0.5">
                            {absent}
                          </p>
                        </div>
                        <div className="bg-amber-50/50 dark:bg-amber-950/20 p-2 rounded-xl text-center border border-amber-200/30">
                          <p className="text-[11px] text-amber-600 dark:text-amber-400 font-bold uppercase">
                            Trễ
                          </p>
                          <p className="text-sm font-black font-inter tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                            {late}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex justify-between items-center text-[12px] font-bold text-on-surface-variant mb-1">
                        <span>Tiến độ điểm danh</span>
                        <span className="font-inter tabular-nums">
                          {progressPct}%
                        </span>
                      </div>
                      <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-300",
                            progressPct === 100
                              ? "bg-emerald-500"
                              : "bg-primary"
                          )}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <StudentRollCallWorkspace
          classId={selectedClassId}
          students={studentsList}
          isLoadingStudents={isLoadingStudents}
          isErrorStudents={isErrorStudents}
          onRetryStudents={refetchStudents}
          selectedDate={selectedDate}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          currentUserId={currentUserId}
        />
      )}
    </div>
  );
}
