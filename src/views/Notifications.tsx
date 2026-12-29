import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Bell,
  MailOpen,
  Trash2,
  Calendar,
  Users,
  AlertTriangle,
  Info,
} from "lucide-react";
import { cn } from "../lib/utils";
import { api } from "../lib/api";
import { toast } from "../stores/toastStore";
import {
  ConfirmDialog,
  useSlidePanel,
  ErrorState,
  EmptyState,
  PageHeader,
  FilterToolbar,
  Button,
} from "../components/ui";
import { NotificationForm } from "../components/forms/NotificationForm";
import { NotificationDetailPanel } from "../components/details/NotificationDetailPanel";
import { useAuthStore } from "../stores/authStore";
import type { NotificationRow } from "../types";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { supabase } from "../lib/supabase";
import { useClassesList } from "../hooks/useClassesList";

interface NotificationWithUser extends NotificationRow {
  users?: { full_name: string; role: string } | null;
}

export function Notifications() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const isPrivileged = user?.role === "admin" || user?.role === "teacher";
  const { openPanel } = useSlidePanel();

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedNotification, setSelectedNotification] =
    useState<NotificationWithUser | null>(null);

  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const debouncedSearch = useDebouncedValue(search, 300);

  const { classesList } = useClassesList();

  const invalidateAllNotifications = () => {
    queryClient.invalidateQueries({ queryKey: ["notifications-list"] });
    queryClient.invalidateQueries({ queryKey: ["topbar-notifications"] });
    queryClient.invalidateQueries({ queryKey: ["sidebar-unread-count"] });
  };

  const {
    data: notificationsResponse,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      "notifications-list",
      selectedType,
      selectedStatus,
      debouncedSearch,
    ],
    queryFn: () => {
      const filters: Record<string, string | number | boolean | null> = {};

      if (selectedType !== "all") {
        filters.type = selectedType;
      }

      if (selectedStatus !== "all") {
        filters.is_read = selectedStatus === "read";
      }

      return api.getAll<NotificationWithUser>(
        "notifications",
        { page: 1, pageSize: 100, sortBy: "sent_at", sortOrder: "desc" },
        {
          search: debouncedSearch || undefined,
          filters: Object.keys(filters).length > 0 ? filters : undefined,
        },
        "*, users:created_by(full_name, role)"
      );
    },
  });
  const notifications =
    (notificationsResponse?.data?.data as NotificationWithUser[]) || [];

  const handleMarkAsRead = async (notif: NotificationWithUser) => {
    try {
      const res = await api.update("notifications", notif.id, {
        is_read: true,
        updated_at: new Date().toISOString(),
      });
      if (res.error) throw new Error(res.error);

      invalidateAllNotifications();
    } catch (err) {
      toast.error("Lỗi", err instanceof Error ? err.message : "Lỗi hệ thống");
    }
  };

  const handleMarkAllRead = async () => {
    const unread = notifications.filter((n) => !n.is_read);
    if (unread.length === 0) return;

    const unreadIds = unread.map((n) => n.id);

    try {
      toast.info("Đang xử lý...");
      const { error } = await (supabase.from("notifications") as any)
        .update({
          is_read: true,
          updated_at: new Date().toISOString(),
        })
        .in("id", unreadIds);

      if (error) throw error;

      toast.success("Đã đánh dấu tất cả thông báo là đã đọc!");
      invalidateAllNotifications();
    } catch {
      toast.error("Lỗi", "Không thể đánh dấu đã đọc toàn bộ");
    }
  };

  const handleDeleteClick = (notif: NotificationWithUser) => {
    setSelectedNotification(notif);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedNotification) return;
    setIsDeleting(true);
    try {
      const res = await api.remove("notifications", selectedNotification.id);
      if (res.error) throw new Error(res.error);

      toast.success("Xóa thông báo thành công!");
      invalidateAllNotifications();
      setIsDeleteDialogOpen(false);
    } catch (err: any) {
      toast.error("Lỗi khi xóa thông báo", err.message || "Lỗi hệ thống");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCreateNotification = () => {
    openPanel({
      title: "Soạn thông báo mới",
      icon: <Plus size={14} />,
      width: 768,
      component: (
        <NotificationForm
          classesList={classesList}
          onSuccess={() => invalidateAllNotifications()}
        />
      ),
    });
  };

  const handleViewDetail = async (notif: NotificationWithUser) => {
    if (!notif.is_read) {
      await handleMarkAsRead(notif);
    }
    openPanel({
      title: "Chi tiết thông báo",
      icon: <Bell size={14} />,
      width: 768,
      component: (
        <NotificationDetailPanel
          notificationId={notif.id}
          classesList={classesList}
          onDeleteSuccess={() => invalidateAllNotifications()}
        />
      ),
    });
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "announcement":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
            <Info className="w-3 h-3" aria-hidden="true" />
            Thông báo
          </span>
        );
      case "reminder":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-warning-container text-on-warning-container border border-warning/20">
            <Calendar className="w-3 h-3" aria-hidden="true" />
            Nhắc nhở
          </span>
        );
      case "alert":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-error-container text-error border border-error/25">
            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
            Khẩn cấp
          </span>
        );
      default:
        return null;
    }
  };

  const getTargetLabel = (target: string, targetId: string | null) => {
    switch (target) {
      case "all":
        return "Toàn trường";
      case "class": {
        const cls = classesList.find((c) => c.id === targetId);
        return `Lớp ${cls?.name || "Đã phân phối"}`;
      }
      case "individual":
        return "Cá nhân";
      default:
        return "Khác";
    }
  };

  return (
    <div className="space-y-5 max-w-[1400px] mx-auto pt-2 md:pt-0 pb-32 md:pb-12">
      <PageHeader
        title="Thông báo"
        subtitle="Quản lý thông báo chung của trường, thông báo theo lớp và tương tác với phụ huynh qua Zalo OA."
        actions={
          <>
            {notifications.some((n) => !n.is_read) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleMarkAllRead}
                leftIcon={<MailOpen className="w-4 h-4" />}
              >
                <span className="hidden sm:inline">Đọc tất cả</span>
                <span className="sm:hidden">Đọc hết</span>
              </Button>
            )}

            {isPrivileged && (
              <Button
                type="button"
                size="sm"
                onClick={handleCreateNotification}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                <span className="hidden sm:inline">Soạn thông báo</span>
                <span className="sm:hidden">Soạn mới</span>
              </Button>
            )}
          </>
        }
      />

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm kiếm nội dung thông báo..."
        hasActiveFilters={
          selectedType !== "all" ||
          selectedStatus !== "all" ||
          Boolean(search)
        }
        onReset={() => {
          setSearch("");
          setSelectedType("all");
          setSelectedStatus("all");
        }}
      >
        <select
          aria-label="Lọc theo phân loại thông báo"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="w-full sm:w-auto min-h-11 md:min-h-10 bg-surface text-on-surface py-2 px-3 rounded-xl border border-outline-variant focus:border-primary focus:outline-none transition-colors text-sm font-semibold cursor-pointer"
        >
          <option value="all">Tất cả phân loại</option>
          <option value="announcement">Thông báo chung</option>
          <option value="reminder">Nhắc nhở</option>
          <option value="alert">Khẩn cấp</option>
        </select>

        <select
          aria-label="Lọc theo trạng thái đọc"
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="w-full sm:w-auto min-h-11 md:min-h-10 bg-surface text-on-surface py-2 px-3 rounded-xl border border-outline-variant focus:border-primary focus:outline-none transition-colors text-sm font-semibold cursor-pointer"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="unread">Chưa đọc</option>
          <option value="read">Đã đọc</option>
        </select>
      </FilterToolbar>

      {/* Notifications list */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 bg-surface border border-outline-variant/20 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <ErrorState onRetry={refetch} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-10 h-10" />}
          title="Hộp thư trống"
          description="Không tìm thấy thông báo nào phù hợp với bộ lọc tìm kiếm hiện tại."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((notif) => {
            const isRead = notif.is_read;
            const senderName = notif.users?.full_name || "Hệ thống";
            const senderRole =
              notif.users?.role === "admin" ? "BGH" : "Giáo viên";

            return (
              <div
                key={notif.id}
                role="button"
                tabIndex={0}
                onClick={() => handleViewDetail(notif)}
                onKeyDown={(e) => {
                  if (
                    e.target === e.currentTarget &&
                    (e.key === "Enter" || e.key === " ")
                  ) {
                    e.preventDefault();
                    handleViewDetail(notif);
                  }
                }}
                className={cn(
                  "p-4 md:p-5 rounded-2xl border transition-colors flex flex-col md:flex-row items-start justify-between gap-4 select-none relative hover:shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  isRead
                    ? "bg-surface border-outline-variant/40 hover:border-outline"
                    : "bg-primary-container/15 border-primary/45 shadow-2xs hover:border-primary"
                )}
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {!isRead && (
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-primary shrink-0"
                        aria-label="Chưa đọc"
                      />
                    )}
                    {getTypeBadge(notif.type)}
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-container-high/60 text-on-surface-variant border border-outline-variant/20">
                      <Users className="w-3 h-3" aria-hidden="true" />
                      Gửi: {getTargetLabel(notif.target, notif.target_id)}
                    </span>
                  </div>

                  <h3
                    className={cn(
                      "text-base font-bold text-on-surface tracking-tight",
                      !isRead && "text-primary"
                    )}
                  >
                    {notif.title}
                  </h3>

                  <p className="text-sm text-on-surface-variant font-medium leading-relaxed max-w-4xl whitespace-pre-line">
                    {notif.content}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-on-surface-variant/80 pt-2 border-t border-outline-variant/15">
                    <span className="flex items-center gap-1 font-inter tabular-nums">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      {new Date(
                        notif.sent_at || notif.created_at
                      ).toLocaleString("vi-VN")}
                    </span>
                    <span aria-hidden="true">|</span>
                    <span>
                      Tác giả:{" "}
                      <span className="font-semibold text-on-surface">
                        {senderName} ({senderRole})
                      </span>
                    </span>
                  </div>
                </div>

                <div
                  className="flex items-center gap-2 self-end md:self-start shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {!isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkAsRead(notif)}
                      aria-label="Đánh dấu đã đọc"
                      className="h-10 w-10 flex items-center justify-center hover:bg-surface-container rounded-xl text-on-surface-variant hover:text-primary transition-colors cursor-pointer border border-outline-variant/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      title="Đánh dấu đã đọc"
                    >
                      <MailOpen className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  {isPrivileged && (
                    <button
                      type="button"
                      onClick={() => handleDeleteClick(notif)}
                      aria-label="Xóa thông báo"
                      className="h-10 w-10 flex items-center justify-center hover:bg-error-container/30 rounded-xl text-on-surface-variant hover:text-error transition-colors cursor-pointer border border-outline-variant/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      title="Xóa thông báo"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={confirmDelete}
        title="Xóa thông báo?"
        message="Bạn có chắc chắn muốn xóa thông báo này? Phụ huynh và các giáo viên sẽ không thể xem lại nội dung thông báo này trên bảng tin."
        confirmText="Xóa thông báo"
        cancelText="Hủy"
        variant="danger"
        isConfirming={isDeleting}
      />
    </div>
  );
}
