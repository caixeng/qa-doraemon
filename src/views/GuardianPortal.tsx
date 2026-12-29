import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Baby, CalendarCheck, DollarSign, Heart, Star } from "lucide-react";
import { cn } from "../lib/utils";
import { supabase } from "../lib/supabase";
import { useAuthStore } from "../stores/authStore";
import {
  formatDate,
  formatCurrency,
  getStatusLabel,
} from "../lib/formatters";
import {
  Badge,
  Skeleton,
  Tabs,
  PageHeader,
  EmptyState,
  ErrorState,
  Table,
  type TableColumn,
} from "../components/ui";
import { Avatar } from "../components/ui/Avatar";
import { MobileCardList } from "../components/mobile/MobileCardList";

type GuardianTab = "overview" | "attendance" | "fees" | "health";

export function getRelationshipLabel(rel?: string | null): string {
  if (!rel) return "Phụ huynh";
  const normalized = rel.trim().toLowerCase();
  switch (normalized) {
    case "me":
    case "mẹ":
      return "Mẹ";
    case "cha":
    case "bo":
    case "bố":
      return "Bố";
    case "ong":
    case "ông":
      return "Ông";
    case "ba":
    case "bà":
      return "Bà";
    case "anh_chi":
      return "Anh/Chị";
    case "nguoi_giam_ho":
    case "khac":
      return "Người giám hộ";
    default:
      return rel;
  }
}

export function GuardianPortal() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<GuardianTab>("overview");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null
  );

  // Get guardian's linked students
  const {
    data: students,
    isLoading: loadingStudents,
    isError: errorStudents,
    refetch: refetchStudents,
  } = useQuery({
    queryKey: ["guardian-students", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("guardians")
        .select(
          "student_id, relationship, students(id, full_name, student_code, date_of_birth, gender, status, profile_image_url)"
        )
        .eq("user_id", user.id);
      if (error) throw error;
      return (data || [])
        .filter((g: any) => Boolean(g.students))
        .map((g: any) => ({
          ...g.students,
          relationship: g.relationship,
        }));
    },
    enabled: !!user?.id,
  });

  const activeStudent = selectedStudentId || students?.[0]?.id;

  const {
    data: attendance,
    isLoading: loadingAttendance,
    isError: errorAttendance,
    refetch: refetchAttendance,
  } = useQuery({
    queryKey: ["guardian-attendance", activeStudent],
    queryFn: async () => {
      if (!activeStudent) return [];
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const { data, error } = await supabase
        .from("attendance")
        .select("id, date, status, note")
        .eq("student_id", activeStudent)
        .gte("date", thirtyDaysAgo.toISOString().slice(0, 10))
        .order("date", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeStudent && (tab === "overview" || tab === "attendance"),
  });

  const {
    data: fees,
    isLoading: loadingFees,
    isError: errorFees,
    refetch: refetchFees,
  } = useQuery({
    queryKey: ["guardian-fees", activeStudent],
    queryFn: async () => {
      if (!activeStudent) return [];
      const { data, error } = await supabase
        .from("tuition_fees")
        .select(
          "id, month, year, total_amount, paid_amount, status, due_date, paid_date"
        )
        .eq("student_id", activeStudent)
        .order("year", { ascending: false })
        .order("month", { ascending: false })
        .limit(12);
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeStudent && (tab === "overview" || tab === "fees"),
  });

  const {
    data: healthRecords,
    isLoading: loadingHealth,
    isError: errorHealth,
    refetch: refetchHealth,
  } = useQuery({
    queryKey: ["guardian-health", activeStudent],
    queryFn: async () => {
      if (!activeStudent) return [];
      const { data, error } = await supabase
        .from("health_records")
        .select("id, record_date, height_cm, weight_kg, health_status, notes")
        .eq("student_id", activeStudent)
        .order("record_date", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeStudent && (tab === "overview" || tab === "health"),
  });

  const currentStudent = students?.find((s: any) => s.id === activeStudent);

  const attendanceStats = attendance
    ? {
        present: attendance.filter(
          (a: any) => a.status === "present" || a.status === "late"
        ).length,
        excused: attendance.filter(
          (a: any) => a.status === "excused" || a.status === "sick"
        ).length,
        unexcused: attendance.filter((a: any) => a.status === "absent").length,
        total: attendance.length,
      }
    : null;

  const feeStats = fees
    ? (() => {
        const totalDue = fees.reduce(
          (s: number, f: any) => s + Number(f.total_amount || 0),
          0
        );
        const totalPaid = fees.reduce(
          (s: number, f: any) => s + Number(f.paid_amount || 0),
          0
        );
        return {
          totalDue,
          totalPaid,
          totalRemaining: Math.max(0, totalDue - totalPaid),
          overdue: fees.filter((f: any) => f.status === "overdue").length,
        };
      })()
    : null;

  const feeColumns: TableColumn<any>[] = [
    {
      key: "period",
      header: "Tháng",
      render: (f) => (
        <span className="font-semibold font-inter tabular-nums text-on-surface">
          T{f.month}/{f.year}
        </span>
      ),
    },
    {
      key: "total_amount",
      header: "Tổng học phí",
      align: "right",
      render: (f) => (
        <span className="font-inter tabular-nums text-on-surface">
          {formatCurrency(f.total_amount)}
        </span>
      ),
    },
    {
      key: "paid_amount",
      header: "Đã đóng",
      align: "right",
      render: (f) => (
        <span className="font-inter tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
          {formatCurrency(f.paid_amount)}
        </span>
      ),
    },
    {
      key: "remaining",
      header: "Còn phải đóng",
      align: "right",
      render: (f) => {
        const remaining = Math.max(
          0,
          Number(f.total_amount || 0) - Number(f.paid_amount || 0)
        );
        return (
          <span
            className={cn(
              "font-inter tabular-nums font-bold",
              remaining > 0
                ? "text-error"
                : "text-emerald-600 dark:text-emerald-400"
            )}
          >
            {formatCurrency(remaining)}
          </span>
        );
      },
    },
    {
      key: "due_date",
      header: "Hạn đóng",
      render: (f) => (
        <span className="font-inter tabular-nums text-on-surface-variant">
          {formatDate(f.due_date)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (f) => (
        <Badge
          variant={
            f.status === "paid"
              ? "success"
              : f.status === "overdue"
              ? "error"
              : f.status === "partial"
              ? "warning"
              : "neutral"
          }
        >
          {getStatusLabel(f.status)}
        </Badge>
      ),
    },
  ];

  if (loadingStudents) {
    return (
      <div className="space-y-6 p-2 md:p-4 max-w-[1200px] mx-auto">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto pb-24 md:pb-12">
      <PageHeader
        title="Cổng Phụ huynh"
        subtitle={`Xin chào, ${user?.full_name || user?.email || "Quý phụ huynh"}`}
        icon={<Baby className="w-5 h-5" />}
      />

      {errorStudents ? (
        <ErrorState onRetry={refetchStudents} />
      ) : !students || students.length === 0 ? (
        <EmptyState
          icon={<Baby className="w-12 h-12" />}
          title="Chưa liên kết hồ sơ của bé"
          description="Tài khoản phụ huynh hiện chưa được liên kết với hồ sơ học sinh nào. Vui lòng liên hệ Giáo viên chủ nhiệm hoặc Văn phòng nhà trường để cập nhật thông tin liên kết."
        />
      ) : (
        <>
          {/* Student selector (if multiple children) */}
          {students.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {students.map((s: any) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStudentId(s.id)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-2xl border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    activeStudent === s.id
                      ? "border-primary bg-primary/10 ring-1 ring-primary/20"
                      : "border-outline-variant/50 bg-surface hover:bg-surface-container-low"
                  )}
                >
                  <Avatar
                    name={s.full_name}
                    src={s.profile_image_url}
                    size="sm"
                  />
                  <div className="text-left">
                    <p className="text-sm font-bold text-on-surface">
                      {s.full_name}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      {s.student_code} • {getRelationshipLabel(s.relationship)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Student info card */}
          {currentStudent && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 md:p-5 bg-surface rounded-2xl border border-outline-variant/40">
              <div className="flex items-center gap-4 flex-1 min-w-0">
                <Avatar
                  name={currentStudent.full_name}
                  src={currentStudent.profile_image_url}
                  size="lg"
                />
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-bold text-on-surface truncate">
                    {currentStudent.full_name}
                  </h2>
                  <p className="text-sm text-on-surface-variant font-inter tabular-nums">
                    Mã HS: {currentStudent.student_code} — Ngày sinh:{" "}
                    {formatDate(currentStudent.date_of_birth)}
                  </p>
                </div>
              </div>
              <Badge
                variant={
                  currentStudent.status === "active" ? "success" : "warning"
                }
              >
                {getStatusLabel(currentStudent.status)}
              </Badge>
            </div>
          )}

          {/* Tabs */}
          <Tabs
            ariaLabel="Danh mục thông tin của bé"
            tabs={[
              { id: "overview", label: "Tổng quan" },
              { id: "attendance", label: "Điểm danh" },
              { id: "fees", label: "Học phí" },
              { id: "health", label: "Sức khoẻ" },
            ]}
            activeTab={tab}
            onChange={(v) => setTab(v as GuardianTab)}
          />

          {/* Overview tab */}
          {tab === "overview" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Attendance summary */}
              <div className="p-4 bg-surface rounded-2xl border border-outline-variant/40">
                <div className="flex items-center gap-2 mb-3">
                  <CalendarCheck
                    className="w-4 h-4 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-on-surface-variant">
                    Điểm danh 30 ngày
                  </span>
                </div>
                {loadingAttendance ? (
                  <Skeleton className="h-8 w-20 rounded" />
                ) : (
                  <>
                    <p className="text-2xl font-bold font-inter tabular-nums text-on-surface">
                      {attendanceStats?.present ?? 0}
                      <span className="text-sm font-normal text-on-surface-variant">
                        /{attendanceStats?.total ?? 0} ngày
                      </span>
                    </p>
                    {(attendanceStats?.unexcused ?? 0) > 0 && (
                      <p className="text-xs text-error font-semibold mt-1">
                        {attendanceStats?.unexcused} ngày vắng không phép
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* Fee summary — shows both Còn phải đóng and Đã đóng */}
              <div className="p-4 bg-surface rounded-2xl border border-outline-variant/40">
                <div className="flex items-center gap-2 mb-3">
                  <DollarSign
                    className="w-4 h-4 text-primary"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-on-surface-variant">
                    Học phí
                  </span>
                </div>
                {loadingFees ? (
                  <Skeleton className="h-8 w-32 rounded" />
                ) : (
                  <>
                    <p className="text-xs font-semibold text-on-surface-variant">
                      Còn phải đóng
                    </p>
                    <p
                      className={cn(
                        "text-xl font-extrabold font-inter tabular-nums mt-0.5",
                        (feeStats?.totalRemaining ?? 0) > 0
                          ? "text-error"
                          : "text-emerald-600 dark:text-emerald-400"
                      )}
                    >
                      {formatCurrency(feeStats?.totalRemaining ?? 0)}
                    </p>
                    <p className="text-xs text-on-surface-variant font-inter tabular-nums mt-1.5">
                      Đã đóng:{" "}
                      <strong className="text-on-surface">
                        {formatCurrency(feeStats?.totalPaid ?? 0)}
                      </strong>
                    </p>
                    {(feeStats?.overdue ?? 0) > 0 && (
                      <p className="text-xs text-error font-semibold mt-1">
                        {feeStats?.overdue} khoản quá hạn
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* Health summary */}
              <div className="p-4 bg-surface rounded-2xl border border-outline-variant/40">
                <div className="flex items-center gap-2 mb-3">
                  <Heart
                    className="w-4 h-4 text-pink-600"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-on-surface-variant">
                    Sức khoẻ gần nhất
                  </span>
                </div>
                {loadingHealth ? (
                  <Skeleton className="h-8 w-20 rounded" />
                ) : healthRecords && healthRecords.length > 0 ? (
                  <>
                    <p className="text-lg font-bold font-inter tabular-nums text-on-surface">
                      {(healthRecords[0] as any).height_cm} cm /{" "}
                      {(healthRecords[0] as any).weight_kg} kg
                    </p>
                    <p className="text-xs text-on-surface-variant font-inter tabular-nums mt-1">
                      Khám: {formatDate((healthRecords[0] as any).record_date)}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-on-surface-variant">
                    Chưa có dữ liệu
                  </p>
                )}
              </div>

              {/* Relationship */}
              <div className="p-4 bg-surface rounded-2xl border border-outline-variant/40">
                <div className="flex items-center gap-2 mb-3">
                  <Star
                    className="w-4 h-4 text-amber-500"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-on-surface-variant">
                    Quan hệ với bé
                  </span>
                </div>
                <p className="text-lg font-bold text-on-surface">
                  {getRelationshipLabel(currentStudent?.relationship)}
                </p>
              </div>
            </div>
          )}

          {/* Attendance detail tab */}
          {tab === "attendance" && (
            <div className="space-y-2.5">
              {loadingAttendance ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 rounded-xl" />
                ))
              ) : errorAttendance ? (
                <ErrorState onRetry={refetchAttendance} />
              ) : attendance && attendance.length > 0 ? (
                attendance.map((a: any) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center gap-3 p-3.5 bg-surface rounded-xl border border-outline-variant/40"
                  >
                    <span className="text-sm font-semibold font-inter tabular-nums text-on-surface w-24">
                      {formatDate(a.date)}
                    </span>
                    <Badge
                      variant={
                        a.status === "present"
                          ? "success"
                          : a.status === "late" ||
                            a.status === "excused" ||
                            a.status === "sick"
                          ? "warning"
                          : "error"
                      }
                    >
                      {a.status === "present"
                        ? "Có mặt"
                        : a.status === "late"
                        ? "Đi muộn"
                        : a.status === "excused"
                        ? "Vắng có phép"
                        : a.status === "sick"
                        ? "Nghỉ ốm"
                        : "Vắng không phép"}
                    </Badge>
                    {a.note && (
                      <span className="text-sm text-on-surface-variant">
                        {a.note}
                      </span>
                    )}
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={<CalendarCheck className="w-10 h-10" />}
                  title="Chưa có dữ liệu điểm danh"
                  description="Chưa có bản ghi điểm danh nào của bé trong 30 ngày gần nhất."
                />
              )}
            </div>
          )}

          {/* Fees detail tab — Mobile Cards + Desktop Table */}
          {tab === "fees" && (
            <>
              {errorFees ? (
                <ErrorState onRetry={refetchFees} />
              ) : loadingFees ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 rounded-xl" />
                  ))}
                </div>
              ) : (
                <>
                  <MobileCardList
                    items={(fees || []).map((f: any) => {
                      const remaining = Math.max(
                        0,
                        Number(f.total_amount || 0) - Number(f.paid_amount || 0)
                      );
                      return {
                        id: f.id,
                        title: `Học phí Tháng ${f.month}/${f.year}`,
                        subtitle: `Hạn đóng: ${formatDate(f.due_date)}`,
                        badge: (
                          <Badge
                            variant={
                              f.status === "paid"
                                ? "success"
                                : f.status === "overdue"
                                ? "error"
                                : f.status === "partial"
                                ? "warning"
                                : "neutral"
                            }
                          >
                            {getStatusLabel(f.status)}
                          </Badge>
                        ),
                        fields: [
                          {
                            label: "Tổng phải thu",
                            value: formatCurrency(f.total_amount),
                          },
                          {
                            label: "Đã đóng",
                            value: formatCurrency(f.paid_amount),
                          },
                          {
                            label: "Còn phải đóng",
                            value: (
                              <span
                                className={
                                  remaining > 0
                                    ? "text-error font-bold"
                                    : "text-emerald-600 dark:text-emerald-400 font-bold"
                                }
                              >
                                {formatCurrency(remaining)}
                              </span>
                            ),
                          },
                        ],
                      };
                    })}
                    emptyMessage="Chưa có dữ liệu học phí"
                  />

                  <div className="hidden md:block">
                    <Table
                      columns={feeColumns}
                      data={fees || []}
                      rowKey={(f) => f.id}
                      emptyTitle="Chưa có dữ liệu học phí"
                      emptyDescription="Thông tin học phí của bé sẽ hiển thị khi nhà trường lập phiếu thu."
                    />
                  </div>
                </>
              )}
            </>
          )}

          {/* Health detail tab */}
          {tab === "health" && (
            <div className="space-y-3">
              {loadingHealth ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl" />
                ))
              ) : errorHealth ? (
                <ErrorState onRetry={refetchHealth} />
              ) : healthRecords && healthRecords.length > 0 ? (
                healthRecords.map((h: any) => (
                  <div
                    key={h.id}
                    className="p-4 bg-surface rounded-2xl border border-outline-variant/40"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold font-inter tabular-nums text-on-surface">
                        {formatDate(h.record_date)}
                      </span>
                      <Badge
                        variant={
                          h.health_status === "normal" ||
                          h.health_status === "Bình thường"
                            ? "success"
                            : "warning"
                        }
                      >
                        {h.health_status === "normal"
                          ? "Bình thường"
                          : h.health_status}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm font-inter tabular-nums">
                      <div>
                        <span className="text-on-surface-variant">
                          Chiều cao:
                        </span>{" "}
                        <span className="font-semibold text-on-surface">
                          {h.height_cm} cm
                        </span>
                      </div>
                      <div>
                        <span className="text-on-surface-variant">
                          Cân nặng:
                        </span>{" "}
                        <span className="font-semibold text-on-surface">
                          {h.weight_kg} kg
                        </span>
                      </div>
                    </div>
                    {h.notes && (
                      <p className="text-sm text-on-surface-variant mt-2">
                        {h.notes}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={<Heart className="w-10 h-10" />}
                  title="Chưa có dữ liệu sức khoẻ"
                  description="Chưa có lượt khám sức khỏe định kỳ nào được ghi nhận cho bé."
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
