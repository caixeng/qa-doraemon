import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Edit2, MessageSquare, Zap } from "lucide-react";
import { cn } from "../lib/utils";
import { api } from "../lib/api";
import {
  DatePicker,
  Skeleton,
  EmptyState,
  ErrorState,
  Button,
  Table,
  Avatar,
  PageHeader,
  FilterToolbar,
  ConfirmDialog,
  type TableColumn,
} from "../components/ui";
import { MobileCardList } from "../components/mobile/MobileCardList";
import { useSlidePanel } from "../context/SlidePanelContext";
import { toast } from "../stores/toastStore";
import { useAuthStore } from "../stores/authStore";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { queryKeys } from "../lib/queryKeys";
import type { TeacherAttendanceStatus } from "../types";

interface TeacherRow {
  id: string;
  full_name: string;
  role: string;
  job_title: string | null;
  work_status: string;
}

interface TeacherAttendanceRecord {
  id: string;
  teacher_id: string;
  status: TeacherAttendanceStatus;
  note: string | null;
}

interface TeacherAttendanceNotePanelContentProps {
  teacher: TeacherRow;
  initialNote: string;
  onSave: (note: string) => void;
  closePanel: () => void;
}

const TeacherAttendanceNotePanelContent: React.FC<
  TeacherAttendanceNotePanelContentProps
> = ({ teacher, initialNote, onSave, closePanel }) => {
  const [note, setNote] = useState(initialNote);

  return (
    <div className="p-6 space-y-5 select-none flex flex-col h-full justify-between">
      <div className="space-y-5">
        <div className="flex items-center gap-3 bg-surface-container-low p-3 rounded-2xl">
          <Avatar name={teacher.full_name} size="md" />
          <div>
            <span className="text-xs text-on-surface-variant font-bold uppercase tracking-wider">
              Giáo viên / Nhân viên
            </span>
            <h4 className="text-sm font-bold text-on-surface font-inter mt-0.5">
              {teacher.full_name}
            </h4>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="teacher-attendance-note"
            className="text-[13px] font-semibold text-on-surface tracking-[0.01em]"
          >
            Lý do / Nội dung ghi chú
          </label>
          <textarea
            id="teacher-attendance-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Nhập lý do vắng, ví dụ: nghỉ ốm, xin phép việc gia đình..."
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

const STATUS_GROUPS: {
  groupLabel: string;
  options: { value: TeacherAttendanceStatus; label: string }[];
}[] = [
  {
    groupLabel: "Làm việc tiêu chuẩn",
    options: [
      { value: "full_day", label: "Đi làm cả ngày" },
      { value: "half_day", label: "Đi làm một buổi" },
    ],
  },
  {
    groupLabel: "Làm việc theo giờ",
    options: [
      { value: "hour_1", label: "Đi làm 1h" },
      { value: "hour_2", label: "Đi làm 2h" },
      { value: "hour_3", label: "Đi làm 3h" },
      { value: "hour_5", label: "Đi làm 5h" },
      { value: "hour_6", label: "Đi làm 6h" },
      { value: "hour_7", label: "Đi làm 7h" },
    ],
  },
  {
    groupLabel: "Nghỉ / Vắng mặt",
    options: [
      { value: "excused_absence", label: "Vắng có phép" },
      { value: "unexcused_absence", label: "Vắng không phép" },
      { value: "unexcused_absence_half", label: "Vắng không phép 1 buổi" },
    ],
  },
];

const STATUS_OPTIONS = STATUS_GROUPS.flatMap((g) => g.options);
const STATUS_LABELS = Object.fromEntries(
  STATUS_OPTIONS.map((o) => [o.value, o.label])
) as Record<TeacherAttendanceStatus, string>;

export function TeacherAttendance() {
  const queryClient = useQueryClient();
  const schoolId =
    useAuthStore((state) => state.user?.school_id) ||
    "00000000-0000-0000-0000-000000000001";
  const currentUserId = useAuthStore((state) => state.user?.id) || null;

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [search, setSearch] = useState("");
  const [showInitConfirm, setShowInitConfirm] = useState(false);
  const formattedDate = format(selectedDate, "yyyy-MM-dd");

  const { openPanel, closePanel } = useSlidePanel();

  const {
    data: teachersResponse,
    isLoading: isLoadingTeachers,
    isError: isErrorTeachers,
    refetch: refetchTeachers,
  } = useQuery({
    queryKey: queryKeys.teachers.list({ work_status: "active" }),
    queryFn: () =>
      api.getAll<TeacherRow>(
        "users",
        { page: 1, pageSize: 500, sortBy: "full_name", sortOrder: "asc" },
        { filters: { work_status: "active" } }
      ),
  });
  const teachersList = teachersResponse?.data?.data || [];

  const filteredTeachers = search.trim()
    ? teachersList.filter((t) =>
        t.full_name.toLowerCase().includes(search.trim().toLowerCase())
      )
    : teachersList;

  const { data: attendanceResponse, isLoading: isLoadingAttendance } = useQuery(
    {
      queryKey: queryKeys.teacherAttendance.records(formattedDate),
      queryFn: () =>
        api.getAll<TeacherAttendanceRecord>(
          "teacher_attendance",
          { page: 1, pageSize: 500 },
          { filters: { date: formattedDate } }
        ),
      enabled: !!formattedDate,
    }
  );
  const attendanceRecords = attendanceResponse?.data?.data || [];

  const attendanceMap = new Map<string, TeacherAttendanceRecord>();
  attendanceRecords.forEach((record) => {
    attendanceMap.set(record.teacher_id, record);
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: queryKeys.teacherAttendance.records(formattedDate),
    });

  const saveMutation = useMutation({
    mutationFn: async ({
      teacherId,
      status,
      note,
      recordId,
    }: {
      teacherId: string;
      status: TeacherAttendanceStatus;
      note?: string | null;
      recordId?: string;
    }) => {
      const payload: any = {
        school_id: schoolId,
        teacher_id: teacherId,
        date: formattedDate,
        status,
        recorded_by: currentUserId,
        updated_at: new Date().toISOString(),
      };
      if (note !== undefined) {
        payload.note = note;
      }
      if (recordId) {
        return api.update("teacher_attendance", recordId, payload);
      }
      return api.create("teacher_attendance", payload);
    },
    onSuccess: (res) => {
      if (res.error) {
        toast.error("Lỗi khi lưu điểm danh", res.error);
      } else {
        invalidate();
      }
    },
    onError: (error: any) => {
      toast.error("Lỗi khi lưu điểm danh", error.message || "Lỗi hệ thống");
    },
  });

  const initMutation = useMutation({
    mutationFn: async () => {
      const missing = filteredTeachers.filter((t) => !attendanceMap.has(t.id));
      const promises = missing.map((t) =>
        api.create("teacher_attendance", {
          school_id: schoolId,
          teacher_id: t.id,
          date: formattedDate,
          status: "full_day" as TeacherAttendanceStatus,
          recorded_by: currentUserId,
        })
      );
      return Promise.all(promises);
    },
    onSuccess: () => {
      toast.success("Đã khởi tạo điểm danh cho các giáo viên còn thiếu!");
      setShowInitConfirm(false);
      invalidate();
    },
    onError: (error: any) => {
      toast.error(
        "Lỗi khi khởi tạo điểm danh",
        error.message || "Lỗi hệ thống"
      );
      setShowInitConfirm(false);
    },
  });

  const handleStatusChange = (
    teacherId: string,
    status: TeacherAttendanceStatus
  ) => {
    const existingRecord = attendanceMap.get(teacherId);
    saveMutation.mutate({
      teacherId,
      status,
      note: existingRecord?.note,
      recordId: existingRecord?.id,
    });
  };

  const handleOpenNotePanel = (teacher: TeacherRow) => {
    const existingRecord = attendanceMap.get(teacher.id);
    const initialNote = existingRecord?.note || "";

    openPanel({
      title: "Ghi chú điểm danh giáo viên",
      icon: <MessageSquare size={14} />,
      width: 460,
      component: (
        <TeacherAttendanceNotePanelContent
          teacher={teacher}
          initialNote={initialNote}
          closePanel={closePanel}
          onSave={(updatedNote) => {
            const status = existingRecord?.status || "full_day";
            saveMutation.mutate(
              {
                teacherId: teacher.id,
                status,
                note: updatedNote,
                recordId: existingRecord?.id,
              },
              {
                onSuccess: () => {
                  closePanel();
                  toast.success("Đã lưu ghi chú!");
                  invalidate();
                },
              }
            );
          }}
        />
      ),
    });
  };

  const renderGroupedOptions = () =>
    STATUS_GROUPS.map((group) => (
      <optgroup key={group.groupLabel} label={group.groupLabel}>
        {group.options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </optgroup>
    ));

  const tableColumns: TableColumn<TeacherRow>[] = [
    {
      key: "stt",
      header: "STT",
      align: "center",
      width: "60px",
      render: (_row, index) => (
        <span className="font-semibold font-inter tabular-nums text-on-surface-variant/80">
          {index + 1}
        </span>
      ),
    },
    {
      key: "teacher",
      header: "Họ tên GV",
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.full_name} size="sm" />
          <div className="min-w-0">
            <h4 className="text-[14px] font-bold font-inter text-on-surface truncate leading-tight">
              {row.full_name}
            </h4>
            {row.job_title && (
              <p className="text-[12px] font-semibold text-on-surface-variant/70 uppercase tracking-wider mt-0.5">
                {row.job_title}
              </p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Tình trạng",
      render: (row) => {
        const record = attendanceMap.get(row.id);
        return (
          <select
            aria-label={`Tình trạng làm việc của ${row.full_name}`}
            value={record?.status || ""}
            onChange={(e) =>
              e.target.value &&
              handleStatusChange(
                row.id,
                e.target.value as TeacherAttendanceStatus
              )
            }
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "w-full max-w-[230px] rounded-xl border px-3 py-2 text-xs font-bold focus:outline-none focus:border-primary cursor-pointer transition-colors",
              record
                ? "bg-primary/10 border-primary/30 text-primary"
                : "bg-surface border-outline-variant/60 text-on-surface-variant"
            )}
          >
            <option value="" disabled>
              Chưa điểm danh
            </option>
            {renderGroupedOptions()}
          </select>
        );
      },
    },
    {
      key: "note",
      header: "Ghi chú",
      render: (row) => {
        const record = attendanceMap.get(row.id);
        const note = record?.note;
        return note ? (
          <div
            className="flex items-start gap-1.5 text-xs text-on-surface-variant max-w-[220px]"
            title={note}
          >
            <MessageSquare
              className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="line-clamp-2 select-text">{note}</span>
          </div>
        ) : (
          <span className="text-xs text-on-surface-variant/50 italic select-none">
            Chưa có ghi chú
          </span>
        );
      },
    },
    {
      key: "date",
      header: "Ngày làm việc",
      render: () => (
        <span className="text-sm font-inter tabular-nums text-on-surface-variant">
          {format(selectedDate, "dd/MM/yyyy")}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (row) => (
        <div
          className="flex justify-end"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => handleOpenNotePanel(row)}
            aria-label={`Thêm ghi chú cho ${row.full_name}`}
            className="h-9 w-9 flex items-center justify-center border border-outline-variant/40 rounded-xl hover:bg-surface-container transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            title="Thêm ghi chú"
          >
            <Edit2
              className="w-4 h-4 text-on-surface-variant"
              aria-hidden="true"
            />
          </button>
        </div>
      ),
    },
  ];

  const isLoading = isLoadingTeachers || isLoadingAttendance;

  const totalTeachers = filteredTeachers.length;
  let fullDayCount = 0;
  let partialCount = 0;
  let excusedCount = 0;
  let unexcusedCount = 0;

  filteredTeachers.forEach((t) => {
    const status = attendanceMap.get(t.id)?.status;
    if (status === "full_day") fullDayCount++;
    else if (status === "half_day" || status?.startsWith("hour_"))
      partialCount++;
    else if (status === "excused_absence") excusedCount++;
    else if (
      status === "unexcused_absence" ||
      status === "unexcused_absence_half"
    )
      unexcusedCount++;
  });

  const markedCount =
    fullDayCount + partialCount + excusedCount + unexcusedCount;
  const unmarkedCount = totalTeachers - markedCount;

  return (
    <div className="animate-in fade-in duration-300 max-w-[1400px] mx-auto pb-24 md:pb-12 space-y-5">
      <PageHeader
        title="Điểm danh Giáo viên"
        subtitle="Theo dõi tình trạng làm việc, vắng mặt của giáo viên và nhân viên theo ngày."
        icon={<ClipboardList className="w-5 h-5" />}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowInitConfirm(true)}
            disabled={unmarkedCount === 0 || initMutation.isPending}
            leftIcon={<Zap className="w-4 h-4" />}
          >
            Khởi tạo điểm danh ({unmarkedCount})
          </Button>
        }
      />

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên giáo viên..."
        hasActiveFilters={Boolean(search)}
        onReset={() => setSearch("")}
        actions={
          <div className="hidden lg:block text-on-surface-variant text-xs font-semibold">
            <strong className="text-primary font-bold">
              {format(selectedDate, "eeee, dd/MM/yyyy", { locale: vi })}
            </strong>
            {" · "}Đã điểm danh:{" "}
            <strong className="text-primary font-bold font-inter tabular-nums">
              {markedCount}/{filteredTeachers.length}
            </strong>
          </div>
        }
      >
        <div className="w-full sm:w-52">
          <DatePicker
            value={selectedDate}
            onChange={(date) => date && setSelectedDate(date)}
          />
        </div>
      </FilterToolbar>

      {/* Statistics Cards */}
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-2.5 md:gap-4">
        <div className="px-3.5 py-3 bg-surface rounded-2xl border border-outline-variant/50 flex flex-col justify-between">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-on-surface-variant">
            Tổng số GV
          </span>
          <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-on-surface mt-1 leading-none">
            {totalTeachers}
          </span>
        </div>
        <div className="px-3.5 py-3 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl border border-emerald-200/70 dark:border-emerald-800/40 flex flex-col justify-between">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Cả ngày
          </span>
          <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-emerald-600 dark:text-emerald-400 mt-1 leading-none">
            {fullDayCount}
          </span>
        </div>
        <div className="px-3.5 py-3 bg-amber-50/50 dark:bg-amber-950/20 rounded-2xl border border-amber-200/70 dark:border-amber-800/40 flex flex-col justify-between">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            1 buổi / giờ
          </span>
          <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-amber-600 dark:text-amber-400 mt-1 leading-none">
            {partialCount}
          </span>
        </div>
        <div className="px-3.5 py-3 bg-sky-50/50 dark:bg-sky-950/20 rounded-2xl border border-sky-200/70 dark:border-sky-800/40 flex flex-col justify-between">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
            Vắng CP
          </span>
          <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-sky-600 dark:text-sky-400 mt-1 leading-none">
            {excusedCount}
          </span>
        </div>
        <div className="px-3.5 py-3 bg-rose-50/50 dark:bg-rose-950/20 rounded-2xl border border-rose-200/70 dark:border-rose-800/40 flex flex-col justify-between">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
            Vắng KP
          </span>
          <span className="text-xl md:text-2xl font-extrabold font-inter tabular-nums text-rose-600 dark:text-rose-400 mt-1 leading-none">
            {unexcusedCount}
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

      {isLoading ? (
        <div className="bg-surface rounded-2xl border border-outline-variant/30 p-6 space-y-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : isErrorTeachers ? (
        <ErrorState onRetry={refetchTeachers} />
      ) : filteredTeachers.length === 0 ? (
        <EmptyState
          title="Không có giáo viên"
          description="Chưa có giáo viên/nhân viên đang hoạt động nào để điểm danh."
          icon={<ClipboardList className="w-10 h-10" />}
        />
      ) : (
        <>
          <div className="md:hidden">
            <MobileCardList
              items={filteredTeachers.map((row) => {
                const record = attendanceMap.get(row.id);
                const status = record?.status;
                const note = record?.note;
                const statusLabel = status ? STATUS_LABELS[status] : null;

                return {
                  id: row.id,
                  title: row.full_name,
                  subtitle: row.job_title || "Giáo viên",
                  avatar: <Avatar name={row.full_name} size="md" />,
                  badge: statusLabel ? (
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[11px] font-extrabold",
                        status === "full_day"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : status === "excused_absence"
                          ? "bg-purple-500/15 text-purple-600 dark:text-purple-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      )}
                    >
                      {statusLabel}
                    </span>
                  ) : undefined,
                  fields: [
                    {
                      label: "Tình trạng",
                      value: (
                        <select
                          aria-label={`Tình trạng làm việc của ${row.full_name}`}
                          value={record?.status || ""}
                          onChange={(e) =>
                            e.target.value &&
                            handleStatusChange(
                              row.id,
                              e.target.value as TeacherAttendanceStatus
                            )
                          }
                          onClick={(e) => e.stopPropagation()}
                          className={cn(
                            "w-full rounded-xl border px-2.5 py-2 text-xs font-bold focus:outline-none cursor-pointer transition-colors",
                            record
                              ? "bg-primary/10 border-primary/30 text-primary"
                              : "bg-surface border-outline-variant/60 text-on-surface-variant"
                          )}
                        >
                          <option value="" disabled>
                            Chưa điểm danh
                          </option>
                          {renderGroupedOptions()}
                        </select>
                      ),
                    },
                    {
                      label: "Ghi chú",
                      value: (
                        <div
                          className="flex items-center justify-between gap-2 w-full"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span
                            className={cn(
                              "text-xs truncate max-w-[140px]",
                              note
                                ? "text-on-surface font-semibold"
                                : "text-on-surface-variant/50 italic"
                            )}
                          >
                            {note || "Chưa có"}
                          </span>
                          <button
                            type="button"
                            aria-label={`Ghi chú cho ${row.full_name}`}
                            onClick={() => handleOpenNotePanel(row)}
                            className="h-9 w-9 flex items-center justify-center rounded-lg text-primary hover:bg-primary/10 transition-colors shrink-0"
                            title="Ghi chú"
                          >
                            <MessageSquare className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ),
                    },
                  ],
                  onClick: () => handleOpenNotePanel(row),
                };
              })}
              emptyMessage="Không có giáo viên/nhân viên nào"
            />
          </div>

          <div className="hidden md:block">
            <Table
              className="rounded-2xl border border-outline-variant/30 shadow-xs bg-surface"
              columns={tableColumns}
              data={filteredTeachers}
              rowKey={(row) => row.id}
            />
          </div>
        </>
      )}

      <ConfirmDialog
        open={showInitConfirm}
        onClose={() => setShowInitConfirm(false)}
        onConfirm={async () => {
          await initMutation.mutateAsync();
        }}
        title="Khởi tạo điểm danh giáo viên?"
        message={`Hệ thống sẽ đánh dấu mặc định "Đi làm cả ngày" cho ${unmarkedCount} giáo viên/nhân viên chưa có dữ liệu điểm danh ngày ${format(selectedDate, "dd/MM/yyyy")}.`}
        confirmText="Khởi tạo ngay"
        cancelText="Hủy"
        variant="info"
        isConfirming={initMutation.isPending}
      />
    </div>
  );
}

export { STATUS_LABELS as TEACHER_ATTENDANCE_STATUS_LABELS };
