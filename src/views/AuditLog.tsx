import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Shield,
  ChevronDown,
  ChevronRight,
  User,
  Clock,
  Database,
} from "lucide-react";
import { cn } from "../lib/utils";
import { api } from "../lib/api";
import { formatDate } from "../lib/formatters";
import {
  Badge,
  Select,
  Skeleton,
  Pagination,
  PageHeader,
  FilterToolbar,
  ErrorState,
  EmptyState,
} from "../components/ui";

const TABLE_OPTIONS = [
  { value: "", label: "Tất cả bảng" },
  { value: "students", label: "Học sinh" },
  { value: "users", label: "Người dùng" },
  { value: "tuition_fees", label: "Học phí" },
  { value: "classes", label: "Lớp học" },
  { value: "attendance", label: "Điểm danh" },
];

const ACTION_COLORS: Record<string, string> = {
  INSERT:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  UPDATE:
    "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400",
  DELETE:
    "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400",
};

const ACTION_LABELS: Record<string, string> = {
  INSERT: "Thêm mới",
  UPDATE: "Cập nhật",
  DELETE: "Xoá",
};

const TABLE_LABELS: Record<string, string> = {
  students: "Học sinh",
  users: "Người dùng",
  tuition_fees: "Học phí",
  classes: "Lớp học",
  attendance: "Điểm danh",
};

const FIELD_LABELS: Record<string, string> = {
  full_name: "Họ và tên",
  name: "Tên",
  status: "Trạng thái",
  class_id: "Mã lớp",
  role: "Vai trò",
  phone: "Số điện thoại",
  email: "Email",
  is_active: "Đang hoạt động",
  total_amount: "Tổng học phí",
  paid_amount: "Đã thanh toán",
  paid_date: "Ngày thanh toán",
  due_date: "Hạn đóng",
  note: "Ghi chú",
  room_number: "Phòng học",
  capacity: "Sức chứa",
  work_status: "Trạng thái công tác",
  job_title: "Chức danh",
  date: "Ngày",
};

interface AuditEntry {
  id: string;
  action: string;
  table_name: string;
  record_id: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
  user_name: string | null;
  user_email: string | null;
}

const PAGE_SIZE = 20;

function formatFieldValue(val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  if (typeof val === "boolean") return val ? "Có" : "Không";
  if (typeof val === "number") return val.toLocaleString("vi-VN");
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

function getEntryDisplayName(entry: AuditEntry): string {
  const src = entry.new_data || entry.old_data;
  if (src) {
    const candidate =
      src.full_name || src.name || src.title || src.student_code || src.email;
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return entry.record_id ? `#${entry.record_id.slice(0, 8)}` : "Bản ghi";
}

function getDiffRows(entry: AuditEntry): { field: string; before: string; after: string }[] {
  const ignored = new Set(["updated_at", "created_at"]);
  const oldObj = entry.old_data || {};
  const newObj = entry.new_data || {};

  if (entry.action === "UPDATE") {
    const keys = Array.from(new Set([...Object.keys(oldObj), ...Object.keys(newObj)]));
    return keys
      .filter((key) => !ignored.has(key))
      .filter((key) => JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key]))
      .map((key) => ({
        field: FIELD_LABELS[key] || key,
        before: formatFieldValue(oldObj[key]),
        after: formatFieldValue(newObj[key]),
      }));
  }

  const target = entry.action === "DELETE" ? oldObj : newObj;
  return Object.keys(target)
    .filter((key) => !ignored.has(key) && target[key] !== null && target[key] !== undefined && target[key] !== "")
    .slice(0, 12)
    .map((key) => ({
      field: FIELD_LABELS[key] || key,
      before: entry.action === "DELETE" ? formatFieldValue(target[key]) : "—",
      after: entry.action === "DELETE" ? "—" : formatFieldValue(target[key]),
    }));
}

export function AuditLog() {
  const [filterTable, setFilterTable] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["audit-log", filterTable, page],
    queryFn: async () => {
      const { data, error } = await api.callRpc<any>("get_audit_log", {
        p_table_name: filterTable || null,
        p_user_id: null,
        p_limit: PAGE_SIZE,
        p_offset: (page - 1) * PAGE_SIZE,
      });
      if (error) throw new Error(error);
      return data as { data: AuditEntry[]; total: number };
    },
  });

  const entries = data?.data ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-24 md:pb-12">
      <PageHeader
        title="Nhật ký hoạt động"
        subtitle="Theo dõi tất cả thao tác thêm, sửa, xoá trong hệ thống"
        icon={<Shield className="w-5 h-5" />}
        badge={
          <Badge variant="neutral">
            <span className="tabular-nums">{total} bản ghi</span>
          </Badge>
        }
      />

      <FilterToolbar
        hasActiveFilters={Boolean(filterTable)}
        onReset={() => {
          setFilterTable("");
          setPage(1);
        }}
      >
        <div className="w-full sm:w-56">
          <Select
            aria-label="Lọc theo bảng dữ liệu"
            value={filterTable}
            onChange={(e) => {
              setFilterTable(e.target.value);
              setPage(1);
            }}
            options={TABLE_OPTIONS}
          />
        </div>
      </FilterToolbar>

      {/* Log entries */}
      <div className="space-y-2">
        {isLoading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="p-4 bg-surface rounded-xl border border-outline-variant/40"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="w-16 h-6 rounded-full" />
                <Skeleton className="w-20 h-5 rounded" />
                <Skeleton className="w-32 h-5 rounded flex-1" />
                <Skeleton className="w-40 h-4 rounded" />
              </div>
            </div>
          ))
        ) : isError ? (
          <ErrorState onRetry={refetch} />
        ) : entries.length === 0 ? (
          <EmptyState
            icon={<Database className="w-10 h-10" />}
            title="Chưa có nhật ký hoạt động"
            description="Các thao tác thêm, sửa, xoá dữ liệu trong hệ thống sẽ hiển thị tại đây."
          />
        ) : (
          entries.map((entry) => {
            const isExpanded = expandedId === entry.id;
            const diffRows = isExpanded ? getDiffRows(entry) : [];

            return (
              <div
                key={entry.id}
                className="bg-surface rounded-2xl border border-outline-variant/40 overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() =>
                    setExpandedId(isExpanded ? null : entry.id)
                  }
                  className="w-full flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 p-4 text-left hover:bg-surface-container-low transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                  )}

                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0",
                      ACTION_COLORS[entry.action] || "bg-surface-container text-on-surface"
                    )}
                  >
                    {ACTION_LABELS[entry.action] || entry.action}
                  </span>

                  <Badge variant="neutral" className="shrink-0">
                    {TABLE_LABELS[entry.table_name] || entry.table_name}
                  </Badge>

                  <span className="text-sm font-semibold text-on-surface truncate flex-1 min-w-[120px]">
                    {getEntryDisplayName(entry)}
                  </span>

                  <span className="flex items-center gap-1.5 text-xs text-on-surface-variant shrink-0">
                    <User className="w-3.5 h-3.5" aria-hidden="true" />
                    {entry.user_name || entry.user_email || "Hệ thống"}
                  </span>

                  <span className="flex items-center gap-1.5 text-xs text-on-surface-variant font-inter tabular-nums shrink-0">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {formatDate(entry.created_at, {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-outline-variant/40 bg-surface-container-low/40">
                    {diffRows.length === 0 ? (
                      <p className="text-xs text-on-surface-variant italic">
                        Không có thay đổi trường dữ liệu nào được ghi nhận.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-outline-variant/40 bg-surface">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="bg-surface-container-low border-b border-outline-variant/30 text-on-surface-variant uppercase tracking-wider">
                              <th className="px-3 py-2 font-bold" scope="col">
                                Trường dữ liệu
                              </th>
                              {entry.action !== "INSERT" && (
                                <th className="px-3 py-2 font-bold" scope="col">
                                  Trước thay đổi
                                </th>
                              )}
                              {entry.action !== "DELETE" && (
                                <th className="px-3 py-2 font-bold" scope="col">
                                  Sau thay đổi
                                </th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/20">
                            {diffRows.map((row) => (
                              <tr key={row.field}>
                                <td className="px-3 py-2 font-semibold text-on-surface whitespace-nowrap">
                                  {row.field}
                                </td>
                                {entry.action !== "INSERT" && (
                                  <td className="px-3 py-2 text-on-surface-variant break-all">
                                    {row.before}
                                  </td>
                                )}
                                {entry.action !== "DELETE" && (
                                  <td className="px-3 py-2 font-medium text-on-surface break-all">
                                    {row.after}
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {total > PAGE_SIZE && (
        <Pagination
          currentPage={page}
          totalItems={total}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
