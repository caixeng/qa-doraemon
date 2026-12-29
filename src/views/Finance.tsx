import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Plus,
  TrendingUp,
  AlertCircle,
  MessageCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  DollarSign,
} from "lucide-react";
import { cn } from "../lib/utils";
import { api } from "../lib/api";
import {
  DatePicker,
  Table,
  type TableColumn,
  Button,
  useSlidePanel,
  ErrorState,
  PageHeader,
  FilterToolbar,
  ConfirmDialog,
} from "../components/ui";
import { MobileCardList } from "../components/mobile/MobileCardList";
import { FeeForm } from "../components/forms/FeeForm";
import { FeeDetailPanel } from "../components/details/FeeDetailPanel";
import { toast } from "../stores/toastStore";
import { zalo, zaloEnabled } from "../lib/zalo";
import { format } from "date-fns";
import { useAppStore } from "../stores/appStore";
import { useClassesList } from "../hooks/useClassesList";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { exportToExcel } from "../lib/excelHelper";
import type { TuitionFeeRow, ClassRow, GuardianRow, FeeStatus } from "../types";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

interface FeeStudentRelation {
  id: string;
  full_name: string;
  student_code: string;
  classes: Pick<ClassRow, "name"> | null;
  guardians: GuardianRow[];
}

interface FeeWithStudent extends TuitionFeeRow {
  students: FeeStudentRelation | null;
}

interface FeeAggregate {
  total_amount: number;
  paid_amount: number;
  status: FeeStatus;
}

interface ChartDataPoint {
  month: string;
  expected: number;
  paid: number;
}

export function Finance() {
  const queryClient = useQueryClient();
  const selectedAcademicYearId = useAppStore(
    (state) => state.selectedAcademicYearId
  );
  const { openPanel } = useSlidePanel();

  // Filters state
  const [selectedMonthYear, setSelectedMonthYear] = useState<string>(
    format(new Date(), "yyyy-MM")
  );
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [page, setPage] = useState(1);
  const pageSize = 12;

  // Action states
  const [isZaloSendingId, setIsZaloSendingId] = useState<string | null>(null);
  const [confirmPaidFee, setConfirmPaidFee] = useState<FeeWithStudent | null>(
    null
  );
  const [isExporting, setIsExporting] = useState(false);

  const [yearStr, monthStr] = selectedMonthYear.split("-");
  const currentMonth = parseInt(monthStr || "1", 10);
  const currentYear = parseInt(yearStr || "2026", 10);

  useEffect(() => {
    setPage(1);
  }, [selectedMonthYear, selectedClassId, selectedStatus, debouncedSearch]);

  useEffect(() => {
    setSelectedClassId("all");
  }, [selectedAcademicYearId]);

  const { classesList } = useClassesList();

  const invalidateFinanceAll = () => {
    queryClient.invalidateQueries({ queryKey: ["tuition-fees-list"] });
    queryClient.invalidateQueries({ queryKey: ["month-aggregates-finance"] });
    queryClient.invalidateQueries({ queryKey: ["finance-chart-data"] });
  };

  // Resolve matching student IDs for class filter and/or search
  const resolveMatchingStudentIds = async (): Promise<string[] | null> => {
    const trimmedSearch = debouncedSearch.trim();
    if (selectedClassId === "all" && !trimmedSearch) {
      return null; // No student-level filter needed
    }
    const studentFilters: Record<string, string | number | boolean> = {};
    if (selectedClassId !== "all") {
      studentFilters.class_id = selectedClassId;
    }
    const { data: studentData } = await api.getAll<Pick<{ id: string }, "id">>(
      "students",
      { page: 1, pageSize: 1000 },
      {
        search: trimmedSearch || undefined,
        filters:
          Object.keys(studentFilters).length > 0 ? studentFilters : undefined,
      },
      "id"
    );
    return studentData?.data?.map((s) => s.id) || [];
  };

  // 2. Fetch tuition fees records
  const {
    data: feesResponse,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      "tuition-fees-list",
      selectedAcademicYearId,
      selectedMonthYear,
      selectedClassId,
      selectedStatus,
      debouncedSearch,
      page,
    ],
    queryFn: async () => {
      const filters: Record<string, string | number | boolean | string[]> = {
        month: currentMonth,
        year: currentYear,
      };

      if (selectedStatus !== "all") {
        filters.status = selectedStatus;
      }

      const matchedStudentIds = await resolveMatchingStudentIds();
      if (matchedStudentIds !== null) {
        if (matchedStudentIds.length === 0) {
          return { data: { data: [], count: 0 }, error: null, count: 0 };
        }
        filters.student_id = matchedStudentIds;
      }

      return api.getAll<FeeWithStudent>(
        "tuition_fees",
        { page, pageSize },
        { filters },
        "*, students(id, full_name, student_code, classes(name), guardians(*))"
      );
    },
  });

  const rawFeesData = feesResponse?.data?.data || [];

  const feesData = [...rawFeesData].sort((a, b) => {
    const nameA = a.students?.full_name || "";
    const nameB = b.students?.full_name || "";
    return nameA.localeCompare(nameB, "vi");
  });

  const totalCount = feesResponse?.data?.count || 0;
  const totalPages = Math.ceil(totalCount / pageSize) || 1;

  // 3. Mark Paid mutation
  const markPaidMutation = useMutation({
    mutationFn: async (feeItem: FeeWithStudent) => {
      return api.update("tuition_fees", feeItem.id, {
        paid_amount: feeItem.total_amount,
        status: "paid",
        paid_date: new Date().toISOString().split("T")[0],
        updated_at: new Date().toISOString(),
      });
    },
    onSuccess: (res) => {
      if (res.error) {
        toast.error("Lỗi khi cập nhật thanh toán", res.error);
      } else {
        toast.success("Đã xác nhận thu đủ học phí!");
        invalidateFinanceAll();
      }
      setConfirmPaidFee(null);
    },
    onError: (err: Error) => {
      toast.error("Lỗi khi cập nhật thanh toán", err.message || "Lỗi hệ thống");
      setConfirmPaidFee(null);
    },
  });

  // Month aggregates (independent of status/search pagination)
  const { data: monthAggregates } = useQuery({
    queryKey: ["month-aggregates-finance", selectedMonthYear, selectedClassId],
    queryFn: async () => {
      const filters: Record<string, string | number | boolean | string[]> = {
        month: currentMonth,
        year: currentYear,
      };

      if (selectedClassId !== "all") {
        const { data: studentData } = await api.getAll<
          Pick<{ id: string }, "id">
        >(
          "students",
          { page: 1, pageSize: 1000 },
          { filters: { class_id: selectedClassId } },
          "id"
        );
        const studentIds = studentData?.data?.map((s) => s.id) || [];
        if (studentIds.length > 0) {
          filters.student_id = studentIds;
        } else {
          return [];
        }
      }

      const res = await api.getAll<FeeAggregate>(
        "tuition_fees",
        { page: 1, pageSize: 2000 },
        { filters },
        "total_amount, paid_amount, status"
      );
      return res.data?.data || [];
    },
  });

  const aggregates = {
    expected: 0,
    paid: 0,
    remaining: 0,
    overdueCount: 0,
    unpaidCount: 0,
    studentCount: monthAggregates?.length ?? 0,
  };

  if (monthAggregates) {
    monthAggregates.forEach((fee) => {
      aggregates.expected += Number(fee.total_amount || 0);
      aggregates.paid += Number(fee.paid_amount || 0);
      if (fee.status !== "paid") {
        aggregates.remaining +=
          Number(fee.total_amount || 0) - Number(fee.paid_amount || 0);
        aggregates.unpaidCount++;
      }
      if (fee.status === "overdue") {
        aggregates.overdueCount++;
      }
    });
  }

  // Monthly summary chart via RPC
  const { data: chartData = [] } = useQuery<ChartDataPoint[]>({
    queryKey: ["finance-chart-data", selectedAcademicYearId],
    queryFn: async () => {
      if (!selectedAcademicYearId) return [];

      const { data, error } = await api.callRpc<any>(
        "finance_monthly_summary",
        {
          p_academic_year_id: selectedAcademicYearId,
        }
      );
      if (error) throw new Error(error);

      return ((data as Record<string, unknown>[]) || []).map((row) => ({
        month: `Tháng ${row.month}`,
        expected: Number(row.expected || 0),
        paid: Number(row.paid || 0),
      }));
    },
    enabled: !!selectedAcademicYearId,
  });

  // Full Excel (.xlsx) export for all filtered rows (not just current 12-row page)
  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const filters: Record<string, string | number | boolean | string[]> = {
        month: currentMonth,
        year: currentYear,
      };
      if (selectedStatus !== "all") {
        filters.status = selectedStatus;
      }
      const matchedStudentIds = await resolveMatchingStudentIds();
      if (matchedStudentIds !== null) {
        if (matchedStudentIds.length === 0) {
          toast.warning(
            "Không có dữ liệu",
            "Không có dữ liệu phiếu thu để xuất file."
          );
          return;
        }
        filters.student_id = matchedStudentIds;
      }

      const res = await api.getAll<FeeWithStudent>(
        "tuition_fees",
        { page: 1, pageSize: 2000 },
        { filters },
        "*, students(id, full_name, student_code, classes(name))"
      );
      const allRows = (res.data?.data || []).sort((a, b) =>
        (a.students?.full_name || "").localeCompare(
          b.students?.full_name || "",
          "vi"
        )
      );

      if (allRows.length === 0) {
        toast.warning(
          "Không có dữ liệu",
          "Không có dữ liệu phiếu thu để xuất file."
        );
        return;
      }

      const exportRows = allRows.map((fee, idx) => ({
        stt: idx + 1,
        student_code: fee.students?.student_code || "",
        full_name: fee.students?.full_name || "",
        class_name: fee.students?.classes?.name || "Chưa xếp lớp",
        base_amount: fee.base_amount || 0,
        meal_amount: fee.meal_amount || 0,
        extra_amount: fee.extra_amount || 0,
        discount: fee.discount || 0,
        total_amount: fee.total_amount || 0,
        paid_amount: fee.paid_amount || 0,
        remaining: Math.max(
          0,
          Number(fee.total_amount || 0) - Number(fee.paid_amount || 0)
        ),
        status:
          fee.status === "paid"
            ? "Đã đóng"
            : fee.status === "partial"
            ? "Đóng một phần"
            : fee.status === "overdue"
            ? "Quá hạn"
            : "Chờ thanh toán",
        due_date: fee.due_date || "",
      }));

      exportToExcel(
        exportRows,
        [
          { key: "stt", label: "STT" },
          { key: "student_code", label: "Mã học sinh" },
          { key: "full_name", label: "Họ tên học sinh" },
          { key: "class_name", label: "Lớp học" },
          { key: "base_amount", label: "Học phí cơ bản (VNĐ)" },
          { key: "meal_amount", label: "Tiền ăn (VNĐ)" },
          { key: "extra_amount", label: "Khoản thu khác (VNĐ)" },
          { key: "discount", label: "Miễn giảm (VNĐ)" },
          { key: "total_amount", label: "Tổng phải thu (VNĐ)" },
          { key: "paid_amount", label: "Đã đóng (VNĐ)" },
          { key: "remaining", label: "Còn lại (VNĐ)" },
          { key: "status", label: "Trạng thái" },
          { key: "due_date", label: "Hạn đóng" },
        ],
        `Hoc_Phi_Thang_${currentMonth}_${currentYear}`,
        `Tháng ${currentMonth}-${currentYear}`
      );
      toast.success(
        "Xuất Excel thành công!",
        `Đã xuất ${exportRows.length} phiếu thu ra file .xlsx.`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Lỗi hệ thống";
      toast.error("Lỗi khi xuất file Excel", message);
    } finally {
      setIsExporting(false);
    }
  };

  const handleZaloReminder = async (feeItem: FeeWithStudent) => {
    const primaryGuardian =
      feeItem.students?.guardians?.find((g) => g.is_primary) ||
      feeItem.students?.guardians?.[0];
    const phone = primaryGuardian?.phone;
    const studentName = feeItem.students?.full_name || "Học sinh";

    if (!phone) {
      toast.error(
        "Không thể nhắc nợ",
        `Học sinh ${studentName} chưa cập nhật số điện thoại phụ huynh.`
      );
      return;
    }

    setIsZaloSendingId(feeItem.id);
    try {
      const remaining =
        Number(feeItem.total_amount) - Number(feeItem.paid_amount);
      const res = await zalo.sendFeeReminder(
        phone,
        studentName,
        remaining,
        feeItem.month
      );
      if (res.success) {
        toast.success(
          `Đã gửi tin nhắn nhắc nợ qua Zalo OA đến phụ huynh của em ${studentName} (${phone})`
        );
      } else {
        throw new Error(res.error || "Lỗi gửi tin nhắn");
      }
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : "Lỗi kết nối";
      toast.error("Lỗi khi gửi Zalo OA", message);
    } finally {
      setIsZaloSendingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "paid":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[12px] bg-emerald-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
            Đã đóng
          </span>
        );
      case "partial":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[12px] bg-sky-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
            Đóng một phần
          </span>
        );
      case "overdue":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[12px] bg-rose-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
            Quá hạn
          </span>
        );
      case "pending":
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[12px] bg-amber-500 text-white font-extrabold tracking-wide shadow-2xs select-none">
            Chờ thanh toán
          </span>
        );
    }
  };

  const handleOpenDetail = (feeId: string) => {
    openPanel({
      title: "Chi tiết phiếu thu học phí",
      icon: <DollarSign size={14} />,
      width: 768,
      component: (
        <FeeDetailPanel
          feeId={feeId}
          onDeleteSuccess={() => invalidateFinanceAll()}
        />
      ),
    });
  };

  const handleCreateFee = () => {
    openPanel({
      title: "Tạo phiếu thu học phí mới",
      icon: <Plus size={14} />,
      width: 768,
      component: <FeeForm onSuccess={() => invalidateFinanceAll()} />,
    });
  };

  const handleEditFee = (fee: FeeWithStudent) => {
    openPanel({
      title: "Chỉnh sửa phiếu thu học phí",
      icon: <Edit2 size={14} />,
      width: 768,
      component: (
        <FeeForm fee={fee} onSuccess={() => invalidateFinanceAll()} />
      ),
    });
  };

  const tableColumns: TableColumn<FeeWithStudent>[] = [
    {
      key: "student",
      header: "Học sinh",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-[12px] shrink-0 font-inter">
            {row.students?.full_name?.substring(0, 2).toUpperCase() || "HS"}
          </div>
          <div>
            <p className="font-bold text-[14px] text-on-surface leading-tight font-inter">
              {row.students?.full_name}
            </p>
            <p className="text-[12px] font-semibold text-on-surface-variant/70 uppercase tracking-widest mt-0.5 select-all">
              {row.students?.student_code}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "class",
      header: "Lớp học",
      render: (row) => (
        <span className="font-semibold text-[13px] text-on-surface-variant">
          {row.students?.classes?.name || "Chưa xếp lớp"}
        </span>
      ),
    },
    {
      key: "total_amount",
      header: "Cần đóng (VNĐ)",
      align: "right",
      render: (row) => (
        <span className="font-bold font-inter tabular-nums text-[14px] text-on-surface">
          {Number(row.total_amount).toLocaleString("vi-VN")} ₫
        </span>
      ),
    },
    {
      key: "paid_amount",
      header: "Đã đóng (VNĐ)",
      align: "right",
      render: (row) => (
        <span
          className={cn(
            "font-semibold font-inter tabular-nums text-[13px]",
            row.status === "paid"
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-on-surface-variant"
          )}
        >
          {Number(row.paid_amount).toLocaleString("vi-VN")} ₫
        </span>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => getStatusBadge(row.status),
    },
    {
      key: "due_date",
      header: "Hạn đóng",
      render: (row) => (
        <span
          className={cn(
            "text-[13px] font-inter tabular-nums",
            row.status === "overdue"
              ? "text-error font-bold"
              : "text-on-surface-variant"
          )}
        >
          {row.due_date ? format(new Date(row.due_date), "dd/MM/yyyy") : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Hành động",
      render: (row) => {
        const hasPhone = !!(
          row.students?.guardians?.find((g) => g.is_primary)?.phone ||
          row.students?.guardians?.[0]?.phone
        );

        return (
          <div
            className="flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => handleOpenDetail(row.id)}
              aria-label={`Xem chi tiết phiếu thu của ${row.students?.full_name || "học sinh"}`}
              className="h-9 w-9 text-primary hover:bg-primary/5 rounded-lg border border-primary/20 hover:border-primary transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              title="Xem chi tiết"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
            </button>

            {row.status !== "paid" && (
              <button
                type="button"
                onClick={() => setConfirmPaidFee(row)}
                aria-label={`Xác nhận đã đóng đủ cho ${row.students?.full_name || "học sinh"}`}
                className="h-9 w-9 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-lg border border-emerald-200/70 hover:border-emerald-400 transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                title="Đã đóng đủ"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            {zaloEnabled && row.status !== "paid" && (
              <button
                type="button"
                onClick={() => handleZaloReminder(row)}
                disabled={isZaloSendingId === row.id || !hasPhone}
                aria-label={
                  hasPhone
                    ? `Gửi nhắc nợ Zalo cho ${row.students?.full_name || "học sinh"}`
                    : "Phụ huynh chưa đăng ký số điện thoại"
                }
                className={cn(
                  "h-9 w-9 rounded-lg border transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  hasPhone
                    ? "text-sky-600 border-sky-200/70 hover:bg-sky-50/70 hover:border-sky-300"
                    : "text-on-surface-variant/40 border-outline-variant/40 cursor-not-allowed opacity-50 bg-surface-container"
                )}
                title={
                  hasPhone ? "Gửi nhắc nợ Zalo" : "Phụ huynh chưa đăng ký SĐT"
                }
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleEditFee(row)}
              aria-label={`Sửa phiếu thu của ${row.students?.full_name || "học sinh"}`}
              className="h-9 w-9 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg border border-outline-variant/40 hover:border-outline transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              title="Sửa thông tin"
            >
              <Edit2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        );
      },
    },
  ];

  const remainingToConfirm = confirmPaidFee
    ? Math.max(
        0,
        Number(confirmPaidFee.total_amount || 0) -
          Number(confirmPaidFee.paid_amount || 0)
      )
    : 0;

  return (
    <div className="animate-in fade-in duration-300 max-w-[1400px] mx-auto pb-24 md:pb-12 space-y-6">
      <PageHeader
        title="Quản lý Học phí"
        subtitle="Tạo và theo dõi phiếu thu học phí bán trú hàng tháng của học sinh."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={isExporting}
              onClick={handleExportExcel}
              leftIcon={<Download className="w-4 h-4" />}
              className="hidden sm:inline-flex"
            >
              Xuất Excel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleCreateFee}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              <span className="sm:hidden">Tạo phiếu</span>
              <span className="hidden sm:inline">Tạo phiếu thu</span>
            </Button>
          </>
        }
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-6">
        <div className="bg-surface-container-lowest rounded-2xl p-4 md:p-5 shadow-xs border border-outline-variant/30 flex flex-col justify-between min-h-[96px] md:min-h-[120px]">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <p className="text-[12px] font-extrabold text-on-surface-variant uppercase tracking-wider">
                Dự kiến thu (Tháng {currentMonth}/{currentYear})
              </p>
              <h2 className="text-[18px] md:text-[22px] font-extrabold font-inter tabular-nums tracking-tight text-on-surface mt-1">
                {aggregates.expected.toLocaleString("vi-VN")} ₫
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
              <TrendingUp className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-outline-variant/20 flex items-center justify-between text-[12px] text-emerald-600 dark:text-emerald-400 font-bold">
            <span>Số phiếu trong tháng</span>
            <span className="font-inter tabular-nums">
              {aggregates.studentCount} học sinh
            </span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 md:p-5 shadow-xs border border-outline-variant/30 flex flex-col justify-between min-h-[96px] md:min-h-[120px]">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <p className="text-[12px] font-extrabold text-on-surface-variant uppercase tracking-wider">
                Đã thực thu
              </p>
              <h2 className="text-[18px] md:text-[22px] font-extrabold font-inter tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400 mt-1">
                {aggregates.paid.toLocaleString("vi-VN")} ₫
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <TrendingUp className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-outline-variant/20 flex items-center justify-between text-[12px] text-on-surface-variant font-bold">
            <span>Tỷ lệ hoàn thành</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-extrabold font-inter tabular-nums">
              Đạt{" "}
              {aggregates.expected > 0
                ? Math.round((aggregates.paid / aggregates.expected) * 100)
                : 0}
              % kế hoạch
            </span>
          </div>
        </div>

        <div className="bg-rose-50/50 dark:bg-rose-950/15 rounded-2xl p-4 md:p-5 shadow-xs border border-rose-200/50 dark:border-rose-900/30 flex flex-col justify-between min-h-[96px] md:min-h-[120px]">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <p className="text-[12px] font-extrabold text-error uppercase tracking-wider">
                Còn nợ / Chưa thanh toán
              </p>
              <h2 className="text-[18px] md:text-[22px] font-extrabold font-inter tabular-nums tracking-tight text-error mt-1">
                {aggregates.remaining.toLocaleString("vi-VN")} ₫
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl bg-rose-500/10 flex items-center justify-center text-error shrink-0">
              <AlertCircle className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-rose-200/30 dark:border-rose-900/20 flex items-center justify-between text-[12px] text-error font-bold">
            <span>Chưa hoàn thành</span>
            <span className="font-inter tabular-nums">
              {aggregates.unpaidCount} học sinh ({aggregates.overdueCount} quá hạn)
            </span>
          </div>
        </div>
      </div>

      {/* Revenue Trend Chart Card */}
      {chartData.length > 0 && (
        <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-3xl p-5 md:p-6 shadow-sm">
          <h2 className="text-[16px] md:text-[18px] font-bold font-inter text-on-surface mb-5">
            Xu hướng doanh thu học phí
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 24, left: 16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="colorExpected" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorPaid" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  className="stroke-outline-variant/30"
                />
                <XAxis
                  dataKey="month"
                  className="text-[12px] font-bold text-on-surface-variant"
                />
                <YAxis
                  className="text-[12px] font-bold text-on-surface-variant"
                  tickFormatter={(tick) => `${(tick / 1000000).toFixed(0)}M`}
                />
                <Tooltip
                  formatter={(value: any) => [
                    `${Number(value).toLocaleString("vi-VN")} ₫`,
                  ]}
                  contentStyle={{
                    backgroundColor: "var(--color-surface)",
                    borderColor: "var(--color-outline-variant)",
                  }}
                />
                <Legend className="text-[12px] font-semibold" />
                <Area
                  type="monotone"
                  name="Dự kiến thu"
                  dataKey="expected"
                  stroke="#0ea5e9"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorExpected)"
                />
                <Area
                  type="monotone"
                  name="Thực tế đã thu"
                  dataKey="paid"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorPaid)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Search + Filters Toolbar */}
      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm tên hoặc mã học sinh..."
        hasActiveFilters={
          selectedClassId !== "all" ||
          selectedStatus !== "all" ||
          Boolean(search)
        }
        onReset={() => {
          setSearch("");
          setSelectedClassId("all");
          setSelectedStatus("all");
        }}
      >
        <div className="w-full sm:w-44">
          <DatePicker
            mode="month"
            value={selectedMonthYear}
            onChange={(val) => val && setSelectedMonthYear(val)}
          />
        </div>

        <select
          aria-label="Lọc theo lớp học"
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="w-full sm:w-44 min-h-11 md:min-h-10 rounded-xl border border-outline-variant bg-surface font-inter text-sm px-3 text-on-surface focus:outline-none focus:border-primary transition-colors cursor-pointer font-semibold"
        >
          <option value="all">Tất cả lớp học</option>
          {classesList.map((c: any) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo trạng thái thanh toán"
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="w-full sm:w-44 min-h-11 md:min-h-10 rounded-xl border border-outline-variant bg-surface font-inter text-sm px-3 text-on-surface focus:outline-none focus:border-primary transition-colors cursor-pointer font-semibold"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="paid">Đã thanh toán</option>
          <option value="pending">Chờ thanh toán</option>
          <option value="partial">Đóng một phần</option>
          <option value="overdue">Quá hạn đóng</option>
        </select>
      </FilterToolbar>

      {/* Main Data List / Table */}
      <div className="bg-surface-container-lowest rounded-2xl shadow-xs border border-outline-variant/30 overflow-hidden flex flex-col">
        <div className="p-3 md:p-4">
          {isError ? (
            <ErrorState onRetry={refetch} />
          ) : (
            <>
              <div className="md:hidden">
                <MobileCardList
                  items={feesData.map((f: any) => {
                    const totalAmount = f.total_amount || 0;
                    const remaining = Math.max(
                      0,
                      totalAmount - (f.paid_amount || 0)
                    );
                    return {
                      id: f.id,
                      title: f.students?.full_name || "Học sinh",
                      subtitle: `Lớp: ${f.students?.classes?.name || "---"} • Mã: ${f.students?.student_code || "---"}`,
                      badge: getStatusBadge(f.status),
                      fields: [
                        {
                          label: "Phải thu",
                          value: `${totalAmount.toLocaleString("vi-VN")} ₫`,
                        },
                        {
                          label: "Đã đóng",
                          value: `${(f.paid_amount || 0).toLocaleString("vi-VN")} ₫`,
                        },
                        {
                          label: "Còn nợ",
                          value: `${remaining.toLocaleString("vi-VN")} ₫`,
                        },
                        {
                          label: "Hạn nộp",
                          value: f.due_date
                            ? format(new Date(f.due_date), "dd/MM/yyyy")
                            : "---",
                        },
                      ],
                      onClick: () => handleOpenDetail(f.id),
                    };
                  })}
                  emptyMessage="Không tìm thấy phiếu thu nào khớp với bộ lọc."
                />
              </div>

              <div className="hidden md:block">
                <Table
                  columns={tableColumns}
                  data={feesData}
                  rowKey={(row) => row.id}
                  onRowClick={(row) => handleOpenDetail(row.id)}
                  loading={isLoading}
                  emptyTitle="Không có dữ liệu phiếu thu"
                  emptyDescription="Không tìm thấy phiếu thu nào khớp với bộ lọc tháng học, từ khóa hoặc trạng thái đã chọn."
                  emptyAction={
                    <Button size="sm" onClick={handleCreateFee} className="mt-1">
                      <Plus className="w-4 h-4" /> Tạo phiếu thu tháng này
                    </Button>
                  }
                />
              </div>
            </>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 md:p-5 border-t border-outline-variant/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-on-surface-variant bg-surface-container-low/30">
            <span className="font-semibold font-inter tabular-nums">
              Hiển thị <strong>{(page - 1) * pageSize + 1}</strong>–
              <strong>{Math.min(page * pageSize, totalCount)}</strong> trong{" "}
              <strong>{totalCount}</strong> phiếu thu
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Trang trước"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="h-10 w-10 flex items-center justify-center border border-outline-variant/50 rounded-xl hover:bg-surface-container-low disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <span className="text-[14px] font-bold font-inter tabular-nums text-on-surface px-3">
                Trang {page} / {totalPages}
              </span>
              <button
                type="button"
                aria-label="Trang sau"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="h-10 w-10 flex items-center justify-center border border-outline-variant/50 rounded-xl hover:bg-surface-container-low disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirm Mark Paid Dialog */}
      <ConfirmDialog
        open={Boolean(confirmPaidFee)}
        onClose={() => setConfirmPaidFee(null)}
        onConfirm={async () => {
          if (confirmPaidFee) {
            await markPaidMutation.mutateAsync(confirmPaidFee);
          }
        }}
        title="Xác nhận thu đủ học phí?"
        message={`Xác nhận đã thu đủ ${remainingToConfirm.toLocaleString("vi-VN")} ₫ cho học sinh "${confirmPaidFee?.students?.full_name || ""}" (Tháng ${confirmPaidFee?.month}/${confirmPaidFee?.year})?`}
        confirmText="Xác nhận đã thu đủ"
        cancelText="Hủy"
        variant="info"
        isConfirming={markPaidMutation.isPending}
      />
    </div>
  );
}
