import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  LayoutGrid,
  Table as TableIcon,
  MessageSquare,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Thermometer,
  Sparkles,
} from "lucide-react";
import { format } from "date-fns";
import { api } from "../../lib/api";
import {
  Button,
  DatePicker,
  EmptyState,
  ErrorState,
  ConfirmDialog,
  Table,
  Avatar,
  type TableColumn,
} from "../ui";
import { useSlidePanel } from "../../context/SlidePanelContext";
import { toast } from "../../stores/toastStore";
import { cn } from "../../lib/utils";
import type {
  StudentRow,
  AttendanceRow,
  AttendanceInsert,
  AttendanceStatus,
} from "../../types/database";

export const ROLL_CALL_STATUSES: {
  value: AttendanceStatus;
  label: string;
  shortLabel: string;
  activeClass: string;
  idleClass: string;
  cardBorderClass: string;
  badgeClass: string;
  icon: typeof CheckCircle2;
}[] = [
  {
    value: "present",
    label: "Có mặt",
    shortLabel: "Có mặt",
    activeClass: "bg-emerald-600 text-white border-emerald-600 shadow-xs",
    idleClass:
      "bg-emerald-50/80 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/40",
    cardBorderClass:
      "border-emerald-300/80 bg-emerald-50/15 dark:bg-emerald-950/10 dark:border-emerald-900/40",
    badgeClass: "bg-emerald-600 text-white",
    icon: CheckCircle2,
  },
  {
    value: "absent",
    label: "Vắng KP",
    shortLabel: "Vắng KP",
    activeClass: "bg-rose-600 text-white border-rose-600 shadow-xs",
    idleClass:
      "bg-rose-50/80 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/40",
    cardBorderClass:
      "border-rose-300/80 bg-rose-50/15 dark:bg-rose-950/10 dark:border-rose-900/40",
    badgeClass: "bg-rose-600 text-white",
    icon: XCircle,
  },
  {
    value: "late",
    label: "Đi trễ",
    shortLabel: "Đi trễ",
    activeClass: "bg-amber-500 text-white border-amber-500 shadow-xs",
    idleClass:
      "bg-amber-50/80 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/40",
    cardBorderClass:
      "border-amber-300/80 bg-amber-50/15 dark:bg-amber-950/10 dark:border-amber-900/40",
    badgeClass: "bg-amber-500 text-white",
    icon: Clock,
  },
  {
    value: "excused",
    label: "Có phép",
    shortLabel: "Có phép",
    activeClass: "bg-sky-600 text-white border-sky-600 shadow-xs",
    idleClass:
      "bg-sky-50/80 hover:bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/40",
    cardBorderClass:
      "border-sky-300/80 bg-sky-50/15 dark:bg-sky-950/10 dark:border-sky-900/40",
    badgeClass: "bg-sky-600 text-white",
    icon: FileText,
  },
  {
    value: "sick",
    label: "Nghỉ ốm",
    shortLabel: "Nghỉ ốm",
    activeClass: "bg-teal-600 text-white border-teal-600 shadow-xs",
    idleClass:
      "bg-teal-50/80 hover:bg-teal-100 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300 border-teal-200/70 dark:border-teal-800/40",
    cardBorderClass:
      "border-teal-300/80 bg-teal-50/15 dark:bg-teal-950/10 dark:border-teal-900/40",
    badgeClass: "bg-teal-600 text-white",
    icon: Thermometer,
  },
];

interface RollCallNotePanelContentProps {
  student: StudentRow;
  initialNote: string;
  onSave: (note: string) => void;
  closePanel: () => void;
}

const RollCallNotePanelContent: React.FC<RollCallNotePanelContentProps> = ({
  student,
  initialNote,
  onSave,
  closePanel,
}) => {
  const [note, setNote] = useState(initialNote);

  return (
    <div className="p-6 space-y-5 select-none flex flex-col h-full justify-between">
      <div className="space-y-5">
        <div className="flex items-center gap-3 bg-surface-container-low p-3 rounded-2xl">
          <Avatar
            src={student.profile_image_url || undefined}
            name={student.full_name}
            size="md"
          />
          <div>
            <span className="text-xs text-on-surface-variant font-bold uppercase tracking-wider">
              Học sinh
            </span>
            <h4 className="text-sm font-bold text-on-surface font-inter mt-0.5">
              {student.full_name}
            </h4>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="rollcall-note-textarea"
            className="text-[13px] font-semibold text-on-surface tracking-[0.01em]"
          >
            Ghi chú sức khỏe / lý do nghỉ
          </label>
          <textarea
            id="rollcall-note-textarea"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ví dụ: nghỉ ốm sốt nhẹ, phụ huynh đón sớm lúc 15h30..."
            className="w-full rounded-xl border border-outline-variant hover:border-outline bg-surface-container-lowest font-inter text-base md:text-sm p-3 text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors min-h-[120px] resize-y"
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-3 border-t border-outline-variant/20">
        <Button type="button" variant="outline" onClick={closePanel}>
          Hủy
        </Button>
        <Button type="button" onClick={() => onSave(note)}>
          Lưu ghi chú
        </Button>
      </div>
    </div>
  );
};

export interface StudentRollCallWorkspaceProps {
  classId: string;
  students: StudentRow[];
  isLoadingStudents?: boolean;
  isErrorStudents?: boolean;
  onRetryStudents?: () => void;
  selectedDate: Date;
  onDateChange?: (date: Date) => void;
  showDatePicker?: boolean;
  showViewToggle?: boolean;
  viewMode: "grid" | "table";
  onViewModeChange: (mode: "grid" | "table") => void;
  currentUserId: string | null;
}

export const StudentRollCallWorkspace: React.FC<
  StudentRollCallWorkspaceProps
> = ({
  classId,
  students,
  isLoadingStudents = false,
  isErrorStudents = false,
  onRetryStudents,
  selectedDate,
  onDateChange,
  showDatePicker = false,
  showViewToggle = false,
  viewMode,
  onViewModeChange,
  currentUserId,
}) => {
  const queryClient = useQueryClient();
  const { openPanel, closePanel } = useSlidePanel();
  const [confirmBulkAbsent, setConfirmBulkAbsent] = useState(false);

  const formattedDate = format(selectedDate, "yyyy-MM-dd");
  const recordsQueryKey = ["attendance-records", classId, formattedDate] as const;

  const {
    data: attendanceResponse,
    isLoading: isLoadingAttendance,
    isError: isErrorAttendance,
    refetch: refetchAttendance,
  } = useQuery({
    queryKey: recordsQueryKey,
    queryFn: () =>
      api.getAll<AttendanceRow>(
        "attendance",
        { page: 1, pageSize: 200 },
        { filters: { class_id: classId, date: formattedDate } }
      ),
    enabled: !!classId && !!formattedDate,
  });

  const attendanceRecords = attendanceResponse?.data?.data || [];
  const attendanceMap = new Map<string, AttendanceRow>();
  attendanceRecords.forEach((rec) => {
    attendanceMap.set(rec.student_id, rec);
  });

  const invalidateRelated = () => {
    queryClient.invalidateQueries({ queryKey: recordsQueryKey });
    queryClient.invalidateQueries({
      queryKey: ["all-attendance-records", formattedDate],
    });
    queryClient.invalidateQueries({
      queryKey: ["class-attendance-stats", classId],
    });
  };

  // Optimistic mutation for instant feedback on touch/click
  const saveAttendanceMutation = useMutation({
    mutationFn: async ({
      studentId,
      status,
      note,
      checkInTime,
      recordId,
    }: {
      studentId: string;
      status: AttendanceStatus;
      note?: string | null;
      checkInTime?: string | null;
      recordId?: string | null;
    }) => {
      const payload = {
        student_id: studentId,
        class_id: classId,
        date: formattedDate,
        status,
        check_in_time:
          checkInTime !== undefined
            ? checkInTime
            : status === "present" || status === "late"
            ? "08:00:00"
            : null,
        note: note !== undefined ? note : null,
        recorded_by: currentUserId,
        updated_at: new Date().toISOString(),
      } satisfies AttendanceInsert;

      if (recordId) {
        return api.update("attendance", recordId, payload);
      }
      return api.create("attendance", payload);
    },
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: recordsQueryKey });
      const previous = queryClient.getQueryData<any>(recordsQueryKey);

      queryClient.setQueryData(recordsQueryKey, (old: any) => {
        const list: AttendanceRow[] = old?.data?.data || [];
        const existingIdx = list.findIndex(
          (r) => r.student_id === variables.studentId
        );
        const optimisticRecord: AttendanceRow = {
          id: variables.recordId || `optimistic-${variables.studentId}`,
          student_id: variables.studentId,
          class_id: classId,
          date: formattedDate,
          status: variables.status,
          check_in_time:
            variables.checkInTime !== undefined
              ? variables.checkInTime
              : variables.status === "present" || variables.status === "late"
              ? "08:00:00"
              : null,
          check_out_time: null,
          note: variables.note !== undefined ? variables.note : null,
          recorded_by: currentUserId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        const nextList =
          existingIdx >= 0
            ? list.map((item, idx) =>
                idx === existingIdx ? { ...item, ...optimisticRecord } : item
              )
            : [...list, optimisticRecord];

        return {
          ...(old || { error: null }),
          data: {
            ...(old?.data || {}),
            data: nextList,
            count: nextList.length,
          },
          count: nextList.length,
        };
      });

      return { previous };
    },
    onError: (err: Error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(recordsQueryKey, context.previous);
      }
      toast.error("Lỗi khi lưu điểm danh", err.message || "Lỗi hệ thống");
    },
    onSuccess: (res, _vars, context) => {
      if (res.error) {
        if (context?.previous) {
          queryClient.setQueryData(recordsQueryKey, context.previous);
        }
        toast.error("Lỗi khi lưu điểm danh", res.error);
      }
    },
    onSettled: () => {
      invalidateRelated();
    },
  });

  const bulkMarkMutation = useMutation({
    mutationFn: async (status: "present" | "absent") => {
      const promises = students.map((student) => {
        const existingRecord = attendanceMap.get(student.id);
        const payload = {
          student_id: student.id,
          class_id: classId,
          date: formattedDate,
          status,
          check_in_time: status === "present" ? "08:00:00" : null,
          note: existingRecord?.note ?? null,
          recorded_by: currentUserId,
          updated_at: new Date().toISOString(),
        } satisfies AttendanceInsert;

        if (existingRecord && !existingRecord.id.startsWith("optimistic-")) {
          return api.update("attendance", existingRecord.id, payload);
        }
        return api.create("attendance", payload);
      });
      return Promise.all(promises);
    },
    onSuccess: () => {
      toast.success("Điểm danh hàng loạt thành công!");
      invalidateRelated();
      setConfirmBulkAbsent(false);
    },
    onError: (error: Error) => {
      toast.error(
        "Lỗi khi điểm danh hàng loạt",
        error.message || "Lỗi hệ thống"
      );
      setConfirmBulkAbsent(false);
    },
  });

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    const existingRecord = attendanceMap.get(studentId);
    const validId =
      existingRecord?.id && !existingRecord.id.startsWith("optimistic-")
        ? existingRecord.id
        : null;
    saveAttendanceMutation.mutate({
      studentId,
      status,
      note: existingRecord?.note ?? null,
      checkInTime: existingRecord?.check_in_time ?? null,
      recordId: validId,
    });
  };

  const handleOpenNotePanel = (student: StudentRow) => {
    const existingRecord = attendanceMap.get(student.id);
    const validId =
      existingRecord?.id && !existingRecord.id.startsWith("optimistic-")
        ? existingRecord.id
        : null;

    openPanel({
      title: "Ghi chú điểm danh",
      icon: <MessageSquare size={14} />,
      width: 460,
      component: (
        <RollCallNotePanelContent
          student={student}
          initialNote={existingRecord?.note || ""}
          closePanel={closePanel}
          onSave={(updatedNote) => {
            const status = existingRecord?.status || "present";
            saveAttendanceMutation.mutate(
              {
                studentId: student.id,
                status,
                note: updatedNote,
                checkInTime: existingRecord?.check_in_time ?? null,
                recordId: validId,
              },
              {
                onSuccess: () => {
                  closePanel();
                  toast.success("Đã lưu ghi chú!");
                },
              }
            );
          }}
        />
      ),
    });
  };

  // Statistics
  const totalStudents = students.length;
  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let excusedCount = 0;
  let sickCount = 0;

  students.forEach((s) => {
    const status = attendanceMap.get(s.id)?.status;
    if (status === "present") presentCount++;
    else if (status === "absent") absentCount++;
    else if (status === "late") lateCount++;
    else if (status === "excused") excusedCount++;
    else if (status === "sick") sickCount++;
  });
  const unmarkedCount =
    totalStudents -
    (presentCount + absentCount + lateCount + excusedCount + sickCount);

  const tableColumns: TableColumn<StudentRow>[] = [
    {
      key: "stt",
      header: "STT",
      align: "center",
      width: "56px",
      render: (_row, index) => (
        <span className="font-semibold font-inter tabular-nums text-on-surface-variant/80">
          {index + 1}
        </span>
      ),
    },
    {
      key: "student",
      header: "Học sinh",
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar
            src={row.profile_image_url || undefined}
            name={row.full_name}
            size="sm"
          />
          <div className="min-w-0">
            <p className="text-[14px] font-bold font-inter text-on-surface truncate leading-tight">
              {row.full_name}
            </p>
            <p className="text-[12px] font-semibold text-on-surface-variant/70 uppercase tracking-wider mt-0.5 select-all">
              {row.student_code}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "attendance",
      header: "Trạng thái điểm danh",
      render: (row) => {
        const currentStatus = attendanceMap.get(row.id)?.status;
        return (
          <div className="flex flex-wrap items-center gap-1.5 select-none">
            {ROLL_CALL_STATUSES.map((opt) => {
              const isSelected = currentStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleStatusChange(row.id, opt.value)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    isSelected ? opt.activeClass : opt.idleClass
                  )}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>
        );
      },
    },
    {
      key: "note",
      header: "Ghi chú sức khỏe / Lý do",
      render: (row) => {
        const note = attendanceMap.get(row.id)?.note;
        return (
          <div className="flex items-center justify-between gap-2 max-w-[260px]">
            {note ? (
              <span
                className="text-xs text-on-surface-variant line-clamp-2 flex-1"
                title={note}
              >
                {note}
              </span>
            ) : (
              <span className="text-xs text-on-surface-variant/50 italic">
                Chưa có ghi chú
              </span>
            )}
            <button
              type="button"
              onClick={() => handleOpenNotePanel(row)}
              aria-label={`Ghi chú cho ${row.full_name}`}
              title={note ? "Sửa ghi chú" : "Thêm ghi chú"}
              className={cn(
                "h-9 w-9 shrink-0 rounded-lg border flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                note
                  ? "bg-primary/10 border-primary/30 text-primary hover:bg-primary/15"
                  : "bg-surface border-outline-variant/50 text-on-surface-variant hover:bg-surface-container"
              )}
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        );
      },
    },
  ];

  const isLoading = isLoadingStudents || isLoadingAttendance;

  return (
    <div className="space-y-4">
      {/* Optional DatePicker / View Toggle Toolbar (used inside ClassDetailPanel) */}
      {(showDatePicker || showViewToggle) && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 bg-surface-container-low/60 p-4 rounded-2xl border border-outline-variant/30">
          {showDatePicker && onDateChange && (
            <div className="w-full sm:w-56">
              <DatePicker
                label="Ngày điểm danh"
                value={selectedDate}
                onChange={(d) => d && onDateChange(d)}
                maxDate={format(new Date(), "yyyy-MM-dd")}
              />
            </div>
          )}

          {showViewToggle && (
            <div className="flex items-center bg-surface-container border border-outline-variant/50 rounded-xl p-1 shrink-0 self-end">
              <button
                type="button"
                aria-label="Xem dạng lưới"
                aria-pressed={viewMode === "grid"}
                onClick={() => onViewModeChange("grid")}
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
                onClick={() => onViewModeChange("table")}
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
      )}

      {/* 6-Card KPI Strip (semantic tokens, tabular-nums, no side-tab borders) */}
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
            {excusedCount + sickCount}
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

      {/* Quick Bulk Banner */}
      {students.length > 0 && (
        <div className="bg-primary-container/20 border border-primary/25 rounded-2xl p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-on-surface">
                Điểm danh nhanh cả lớp
              </h3>
              <p className="text-xs text-on-surface-variant">
                Chạm 1 lần để cập nhật đồng loạt ({students.length} học sinh)
                {saveAttendanceMutation.isPending && " • Đang đồng bộ..."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              size="sm"
              onClick={() => bulkMarkMutation.mutate("present")}
              disabled={bulkMarkMutation.isPending}
              loading={bulkMarkMutation.isPending && !confirmBulkAbsent}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
              className="flex-1 sm:flex-initial bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Tất cả Có Mặt
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmBulkAbsent(true)}
              disabled={bulkMarkMutation.isPending}
              leftIcon={<XCircle className="w-4 h-4 text-rose-500" />}
              className="flex-1 sm:flex-initial border-rose-300/70 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              Tất cả Vắng
            </Button>
          </div>
        </div>
      )}

      {/* Main Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-surface-container-low animate-pulse"
            />
          ))}
        </div>
      ) : isErrorStudents || isErrorAttendance ? (
        <ErrorState
          onRetry={() => {
            onRetryStudents?.();
            refetchAttendance();
          }}
        />
      ) : students.length === 0 ? (
        <EmptyState
          title="Không có học sinh"
          description="Lớp học này hiện tại chưa có học sinh đang theo học."
          icon={<Users className="w-10 h-10" />}
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {students.map((student) => {
            const record = attendanceMap.get(student.id);
            const status = record?.status;
            const note = record?.note;
            const activeStatusMeta = ROLL_CALL_STATUSES.find(
              (s) => s.value === status
            );

            return (
              <div
                key={student.id}
                className={cn(
                  "bg-surface rounded-2xl border p-4 shadow-2xs transition-colors flex flex-col justify-between gap-3",
                  activeStatusMeta
                    ? activeStatusMeta.cardBorderClass
                    : "border-outline-variant/40"
                )}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Avatar
                      src={student.profile_image_url || undefined}
                      name={student.full_name}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h4 className="text-[15px] font-bold font-inter text-on-surface truncate leading-tight">
                        {student.full_name}
                      </h4>
                      <p className="text-xs font-semibold text-on-surface-variant/70 uppercase tracking-wider mt-0.5 select-all">
                        {student.student_code}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {activeStatusMeta ? (
                      <span
                        className={cn(
                          "px-2.5 py-0.5 rounded-full text-[11.5px] font-extrabold select-none",
                          activeStatusMeta.badgeClass
                        )}
                      >
                        {activeStatusMeta.label}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[11.5px] bg-surface-container text-on-surface-variant border border-outline-variant/40 font-semibold select-none">
                        Chưa báo
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenNotePanel(student)}
                      aria-label={`Ghi chú cho ${student.full_name}`}
                      title={note ? `Ghi chú: ${note}` : "Thêm ghi chú"}
                      className={cn(
                        "h-9 w-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        note
                          ? "bg-primary/10 border-primary/30 text-primary hover:bg-primary/15"
                          : "bg-surface-container-low border-outline-variant/40 text-on-surface-variant hover:bg-surface-container"
                      )}
                    >
                      <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {note && (
                  <div className="bg-surface-container-low/70 border border-outline-variant/25 rounded-xl px-3 py-2 flex gap-2 items-start text-xs text-on-surface-variant">
                    <MessageSquare
                      className="w-3.5 h-3.5 mt-0.5 text-primary shrink-0"
                      aria-hidden="true"
                    />
                    <span className="line-clamp-2">{note}</span>
                  </div>
                )}

                {/* 5-Status 1-Tap Touch Controls */}
                <div className="grid grid-cols-5 gap-1.5 pt-2.5 border-t border-outline-variant/25 select-none">
                  {ROLL_CALL_STATUSES.map((opt) => {
                    const Icon = opt.icon;
                    const isSelected = status === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleStatusChange(student.id, opt.value)}
                        className={cn(
                          "min-h-11 md:min-h-10 px-1 py-1.5 rounded-xl text-[11px] font-bold border flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                          isSelected ? opt.activeClass : opt.idleClass
                        )}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate max-w-full">{opt.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Table
          className="rounded-2xl border border-outline-variant/30 shadow-xs bg-surface"
          columns={tableColumns}
          data={students}
          rowKey={(row) => row.id}
        />
      )}

      <ConfirmDialog
        open={confirmBulkAbsent}
        onClose={() => setConfirmBulkAbsent(false)}
        onConfirm={async () => {
          await bulkMarkMutation.mutateAsync("absent");
        }}
        title="Đánh dấu tất cả học sinh Vắng?"
        message={`Bạn có chắc chắn muốn đánh dấu toàn bộ ${students.length} học sinh của lớp này là "Vắng không phép" trong ngày ${format(selectedDate, "dd/MM/yyyy")}?`}
        confirmText="Xác nhận Vắng tất cả"
        cancelText="Hủy"
        variant="danger"
        isConfirming={bulkMarkMutation.isPending}
      />
    </div>
  );
};
