import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Download,
  Users,
  DollarSign,
  CalendarCheck,
} from "lucide-react";
import { api } from "../lib/api";
import { formatCurrency, getGradeName } from "../lib/formatters";
import { useAppStore } from "../stores/appStore";
import { toast } from "../stores/toastStore";
import {
  Button,
  Select,
  Skeleton,
  Tabs,
  Badge,
  PageHeader,
  Table,
  type TableColumn,
  EmptyState,
  ErrorState,
} from "../components/ui";
import { MobileCardList } from "../components/mobile/MobileCardList";
import * as XLSX from "xlsx";

type ReportTab = "students" | "attendance" | "finance";

interface StudentClassReportRow {
  class_id: string;
  class_name: string;
  grade_level: string;
  teacher_name: string;
  total: number;
  active: number;
}

interface AttendanceReportRow {
  class_id: string;
  class_name: string;
  grade_level: string;
  total_students: number;
  present_count: number;
  excused_count: number;
  unexcused_count: number;
  total_records: number;
  attendance_rate: number;
}

interface FinanceReportRow {
  class_id: string;
  class_name: string;
  grade_level: string;
  total_students: number;
  total_expected: number;
  total_paid: number;
  total_remaining: number;
  paid_count: number;
  unpaid_count: number;
  overdue_count: number;
  partial_count: number;
  collection_rate: number;
}

const MONTHS = [
  { value: "", label: "Cả năm" },
  ...Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1),
    label: `Tháng ${i + 1}`,
  })),
];

const TABS: { value: ReportTab; label: string; icon: typeof Users }[] = [
  { value: "students", label: "Học sinh", icon: Users },
  { value: "attendance", label: "Điểm danh", icon: CalendarCheck },
  { value: "finance", label: "Tài chính", icon: DollarSign },
];

export function Reports() {
  const selectedAcademicYearId = useAppStore((s) => s.selectedAcademicYearId);
  const [tab, setTab] = useState<ReportTab>("students");
  const [month, setMonth] = useState("");

  // ── Student summary ──
  const {
    data: studentReport,
    isLoading: loadingStudents,
    isError: errorStudents,
    refetch: refetchStudents,
  } = useQuery({
    queryKey: ["report-students", selectedAcademicYearId],
    queryFn: async () => {
      if (!selectedAcademicYearId) return null;
      const { data, error } = await api.callRpc<any>(
        "report_students_summary",
        { p_academic_year_id: selectedAcademicYearId }
      );
      if (error) throw new Error(error);
      return data as {
        by_grade: {
          grade_level: string;
          total: number;
          active: number;
          male: number;
          female: number;
        }[];
        by_class: StudentClassReportRow[];
        total_active: number;
      };
    },
    enabled: tab === "students" && !!selectedAcademicYearId,
  });

  // ── Attendance report ──
  const {
    data: attendanceReport,
    isLoading: loadingAttendance,
    isError: errorAttendance,
    refetch: refetchAttendance,
  } = useQuery({
    queryKey: ["report-attendance", selectedAcademicYearId, month],
    queryFn: async () => {
      if (!selectedAcademicYearId) return null;
      const { data, error } = await api.callRpc<any>("report_attendance", {
        p_academic_year_id: selectedAcademicYearId,
        p_month: month ? parseInt(month, 10) : null,
        p_class_id: null,
      });
      if (error) throw new Error(error);
      return data as AttendanceReportRow[];
    },
    enabled: tab === "attendance" && !!selectedAcademicYearId,
  });

  // ── Finance report ──
  const {
    data: financeReport,
    isLoading: loadingFinance,
    isError: errorFinance,
    refetch: refetchFinance,
  } = useQuery({
    queryKey: ["report-finance", selectedAcademicYearId, month],
    queryFn: async () => {
      if (!selectedAcademicYearId) return null;
      const { data, error } = await api.callRpc<any>("report_finance", {
        p_academic_year_id: selectedAcademicYearId,
        p_month: month ? parseInt(month, 10) : null,
        p_class_id: null,
      });
      if (error) throw new Error(error);
      return data as FinanceReportRow[];
    },
    enabled: tab === "finance" && !!selectedAcademicYearId,
  });

  // ── Export Excel ──
  function exportExcel() {
    let sheetData: Record<string, unknown>[] = [];
    let sheetName = "";

    if (tab === "students" && studentReport?.by_class) {
      sheetName = "Hoc_sinh";
      sheetData = studentReport.by_class.map((c) => ({
        Lớp: c.class_name,
        Khối: getGradeName(c.grade_level),
        "GV chủ nhiệm": c.teacher_name || "",
        "Tổng HS": c.total,
        "Đang học": c.active,
      }));
    } else if (tab === "attendance" && attendanceReport) {
      sheetName = "Diem_danh";
      sheetData = attendanceReport.map((r) => ({
        Lớp: r.class_name,
        Khối: getGradeName(r.grade_level),
        "Tổng HS": r.total_students,
        "Có mặt": r.present_count,
        "Vắng CP": r.excused_count,
        "Vắng KP": r.unexcused_count,
        "Tỷ lệ (%)": r.attendance_rate ?? 0,
      }));
    } else if (tab === "finance" && financeReport) {
      sheetName = "Tai_chinh";
      sheetData = financeReport.map((r) => ({
        Lớp: r.class_name,
        Khối: getGradeName(r.grade_level),
        "Tổng HS": r.total_students,
        "Dự kiến thu": r.total_expected,
        "Đã thu": r.total_paid,
        "Còn thiếu": r.total_remaining,
        "Đã đóng": r.paid_count,
        "Chưa đóng": r.unpaid_count,
        "Quá hạn": r.overdue_count,
        "Tỷ lệ thu (%)": r.collection_rate ?? 0,
      }));
    }

    if (sheetData.length === 0) {
      toast.warning("Không có dữ liệu để xuất");
      return;
    }

    const ws = XLSX.utils.json_to_sheet(sheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(
      wb,
      `Bao_cao_${sheetName}_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    toast.success("Đã xuất file Excel");
  }

  const isLoading =
    (tab === "students" && loadingStudents) ||
    (tab === "attendance" && loadingAttendance) ||
    (tab === "finance" && loadingFinance);

  const isError =
    (tab === "students" && errorStudents) ||
    (tab === "attendance" && errorAttendance) ||
    (tab === "finance" && errorFinance);

  const handleRetry = () => {
    if (tab === "students") refetchStudents();
    else if (tab === "attendance") refetchAttendance();
    else refetchFinance();
  };

  const studentColumns: TableColumn<StudentClassReportRow>[] = [
    {
      key: "class_name",
      header: "Lớp",
      sortable: true,
      render: (c) => <span className="font-semibold text-on-surface">{c.class_name}</span>,
    },
    {
      key: "grade_level",
      header: "Khối",
      render: (c) => (
        <span className="text-on-surface-variant">{getGradeName(c.grade_level)}</span>
      ),
    },
    {
      key: "teacher_name",
      header: "GV chủ nhiệm",
      render: (c) => (
        <span className="text-on-surface-variant">{c.teacher_name || "—"}</span>
      ),
    },
    {
      key: "total",
      header: "Tổng HS",
      align: "right",
      sortable: true,
      render: (c) => <span className="font-inter tabular-nums">{c.total}</span>,
    },
    {
      key: "active",
      header: "Đang học",
      align: "right",
      sortable: true,
      render: (c) => (
        <span className="text-primary font-semibold font-inter tabular-nums">
          {c.active}
        </span>
      ),
    },
  ];

  const attendanceColumns: TableColumn<AttendanceReportRow>[] = [
    {
      key: "class_name",
      header: "Lớp",
      sortable: true,
      render: (r) => <span className="font-semibold text-on-surface">{r.class_name}</span>,
    },
    {
      key: "grade_level",
      header: "Khối",
      render: (r) => (
        <span className="text-on-surface-variant">{getGradeName(r.grade_level)}</span>
      ),
    },
    {
      key: "total_students",
      header: "Tổng HS",
      align: "right",
      render: (r) => <span className="font-inter tabular-nums">{r.total_students}</span>,
    },
    {
      key: "present_count",
      header: "Có mặt",
      align: "right",
      render: (r) => (
        <span className="text-emerald-600 dark:text-emerald-400 font-semibold font-inter tabular-nums">
          {r.present_count}
        </span>
      ),
    },
    {
      key: "excused_count",
      header: "Vắng CP",
      align: "right",
      render: (r) => (
        <span className="text-amber-600 dark:text-amber-400 font-semibold font-inter tabular-nums">
          {r.excused_count}
        </span>
      ),
    },
    {
      key: "unexcused_count",
      header: "Vắng KP",
      align: "right",
      render: (r) => (
        <span className="text-error font-semibold font-inter tabular-nums">
          {r.unexcused_count}
        </span>
      ),
    },
    {
      key: "attendance_rate",
      header: "Tỷ lệ",
      align: "right",
      sortable: true,
      render: (r) => (
        <Badge
          variant={
            r.attendance_rate >= 90
              ? "success"
              : r.attendance_rate >= 70
              ? "warning"
              : "error"
          }
        >
          <span className="tabular-nums">{r.attendance_rate ?? 0}%</span>
        </Badge>
      ),
    },
  ];

  const financeColumns: TableColumn<FinanceReportRow>[] = [
    {
      key: "class_name",
      header: "Lớp",
      sortable: true,
      render: (r) => <span className="font-semibold text-on-surface">{r.class_name}</span>,
    },
    {
      key: "grade_level",
      header: "Khối",
      render: (r) => (
        <span className="text-on-surface-variant">{getGradeName(r.grade_level)}</span>
      ),
    },
    {
      key: "total_expected",
      header: "Dự kiến",
      align: "right",
      sortable: true,
      render: (r) => (
        <span className="font-inter tabular-nums">
          {formatCurrency(r.total_expected)}
        </span>
      ),
    },
    {
      key: "total_paid",
      header: "Đã thu",
      align: "right",
      sortable: true,
      render: (r) => (
        <span className="text-emerald-600 dark:text-emerald-400 font-semibold font-inter tabular-nums">
          {formatCurrency(r.total_paid)}
        </span>
      ),
    },
    {
      key: "total_remaining",
      header: "Còn thiếu",
      align: "right",
      sortable: true,
      render: (r) => (
        <span className="text-error font-semibold font-inter tabular-nums">
          {formatCurrency(r.total_remaining)}
        </span>
      ),
    },
    {
      key: "overdue_count",
      header: "Quá hạn",
      align: "right",
      render: (r) =>
        r.overdue_count > 0 ? (
          <Badge variant="error">{r.overdue_count}</Badge>
        ) : (
          <span className="text-on-surface-variant/50">0</span>
        ),
    },
    {
      key: "collection_rate",
      header: "Tỷ lệ",
      align: "right",
      sortable: true,
      render: (r) => (
        <Badge
          variant={
            r.collection_rate >= 90
              ? "success"
              : r.collection_rate >= 70
              ? "warning"
              : "error"
          }
        >
          <span className="tabular-nums">{r.collection_rate ?? 0}%</span>
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-24 md:pb-12">
      <PageHeader
        title="Báo cáo & Thống kê"
        subtitle="Báo cáo tổng hợp theo lớp, khối, năm học"
        icon={<BarChart3 className="w-5 h-5" />}
        actions={
          <Button
            type="button"
            onClick={exportExcel}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Xuất Excel
          </Button>
        }
      />

      {!selectedAcademicYearId ? (
        <EmptyState
          title="Chưa chọn năm học"
          description="Vui lòng chọn năm học trên thanh công cụ để xem báo cáo tổng hợp."
          icon={<BarChart3 className="w-10 h-10" />}
        />
      ) : (
        <>
          {/* Tabs + Month filter */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <Tabs
              tabs={TABS.map((t) => ({ id: t.value, label: t.label }))}
              activeTab={tab}
              onChange={(v) => setTab(v as ReportTab)}
            />
            {tab !== "students" && (
              <div className="w-full sm:w-44">
                <Select
                  aria-label="Chọn tháng báo cáo"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  options={MONTHS}
                />
              </div>
            )}
          </div>

          {/* Content */}
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState onRetry={handleRetry} />
          ) : (
            <>
              {/* Students tab */}
              {tab === "students" && studentReport && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                    <div className="p-4 bg-surface rounded-2xl border border-outline-variant/40">
                      <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                        Tổng HS đang học
                      </p>
                      <p className="text-2xl font-bold font-inter tabular-nums text-primary mt-1">
                        {studentReport.total_active}
                      </p>
                    </div>
                    {studentReport.by_grade?.map((g) => (
                      <div
                        key={g.grade_level}
                        className="p-4 bg-surface rounded-2xl border border-outline-variant/40"
                      >
                        <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                          {getGradeName(g.grade_level)}
                        </p>
                        <p className="text-2xl font-bold font-inter tabular-nums text-on-surface mt-1">
                          {g.active}
                          <span className="text-sm font-normal text-on-surface-variant ml-1">
                            / {g.total}
                          </span>
                        </p>
                        <p className="text-xs text-on-surface-variant mt-1 font-inter tabular-nums">
                          Nam: {g.male} — Nữ: {g.female}
                        </p>
                      </div>
                    ))}
                  </div>

                  <MobileCardList
                    items={(studentReport.by_class || []).map((c) => ({
                      id: c.class_id,
                      title: c.class_name,
                      subtitle: `${getGradeName(c.grade_level)} • GVCN: ${c.teacher_name || "Chưa phân công"}`,
                      badge: (
                        <Badge variant="info">
                          <span className="tabular-nums">{c.active}/{c.total} HS</span>
                        </Badge>
                      ),
                    }))}
                    emptyMessage="Chưa có dữ liệu lớp học trong năm học này"
                  />

                  <div className="hidden md:block">
                    <Table
                      columns={studentColumns}
                      data={studentReport.by_class || []}
                      rowKey={(c) => c.class_id}
                      emptyTitle="Chưa có dữ liệu học sinh"
                      emptyDescription="Không có lớp học nào trong năm học hiện tại."
                    />
                  </div>
                </div>
              )}

              {/* Attendance tab */}
              {tab === "attendance" && attendanceReport && (
                <>
                  <MobileCardList
                    items={attendanceReport.map((r) => ({
                      id: r.class_id,
                      title: r.class_name,
                      subtitle: getGradeName(r.grade_level),
                      badge: (
                        <Badge
                          variant={
                            r.attendance_rate >= 90
                              ? "success"
                              : r.attendance_rate >= 70
                              ? "warning"
                              : "error"
                          }
                        >
                          <span className="tabular-nums">{r.attendance_rate ?? 0}%</span>
                        </Badge>
                      ),
                      fields: [
                        { label: "Có mặt", value: r.present_count },
                        { label: "Vắng CP", value: r.excused_count },
                        { label: "Vắng KP", value: r.unexcused_count },
                        { label: "Tổng HS", value: r.total_students },
                      ],
                    }))}
                    emptyMessage="Chưa có dữ liệu điểm danh"
                  />

                  <div className="hidden md:block">
                    <Table
                      columns={attendanceColumns}
                      data={attendanceReport}
                      rowKey={(r) => r.class_id}
                      emptyTitle="Chưa có dữ liệu điểm danh"
                      emptyDescription="Không có bản ghi điểm danh nào trong khoảng thời gian đã chọn."
                    />
                  </div>
                </>
              )}

              {/* Finance tab */}
              {tab === "finance" && financeReport && (
                <div className="space-y-4">
                  {financeReport.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="p-4 bg-surface rounded-2xl border border-outline-variant/40">
                        <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                          Dự kiến thu
                        </p>
                        <p className="text-lg font-bold font-inter tabular-nums text-on-surface mt-1">
                          {formatCurrency(
                            financeReport.reduce(
                              (s, r) => s + (r.total_expected || 0),
                              0
                            )
                          )}
                        </p>
                      </div>
                      <div className="p-4 bg-surface rounded-2xl border border-outline-variant/40">
                        <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                          Đã thu
                        </p>
                        <p className="text-lg font-bold font-inter tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                          {formatCurrency(
                            financeReport.reduce(
                              (s, r) => s + (r.total_paid || 0),
                              0
                            )
                          )}
                        </p>
                      </div>
                      <div className="p-4 bg-surface rounded-2xl border border-outline-variant/40">
                        <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                          Còn thiếu
                        </p>
                        <p className="text-lg font-bold font-inter tabular-nums text-error mt-1">
                          {formatCurrency(
                            financeReport.reduce(
                              (s, r) => s + (r.total_remaining || 0),
                              0
                            )
                          )}
                        </p>
                      </div>
                    </div>
                  )}

                  <MobileCardList
                    items={financeReport.map((r) => ({
                      id: r.class_id,
                      title: r.class_name,
                      subtitle: getGradeName(r.grade_level),
                      badge: (
                        <Badge
                          variant={
                            r.collection_rate >= 90
                              ? "success"
                              : r.collection_rate >= 70
                              ? "warning"
                              : "error"
                          }
                        >
                          <span className="tabular-nums">{r.collection_rate ?? 0}%</span>
                        </Badge>
                      ),
                      fields: [
                        { label: "Dự kiến", value: formatCurrency(r.total_expected) },
                        { label: "Đã thu", value: formatCurrency(r.total_paid) },
                        { label: "Còn thiếu", value: formatCurrency(r.total_remaining) },
                        { label: "Quá hạn", value: `${r.overdue_count} phiếu` },
                      ],
                    }))}
                    emptyMessage="Chưa có dữ liệu tài chính"
                  />

                  <div className="hidden md:block">
                    <Table
                      columns={financeColumns}
                      data={financeReport}
                      rowKey={(r) => r.class_id}
                      emptyTitle="Chưa có dữ liệu tài chính"
                      emptyDescription="Không có phiếu thu học phí nào trong khoảng thời gian đã chọn."
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
