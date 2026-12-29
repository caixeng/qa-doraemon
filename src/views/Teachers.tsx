import {
  Plus,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Users,
  LayoutGrid,
  List,
  Edit2,
  Trash2,
  Eye,
  User,
  FileSpreadsheet,
} from "lucide-react";
import { cn } from "../lib/utils";
import {
  Table,
  type TableColumn,
  ConfirmDialog,
  useSlidePanel,
  ExcelImportModal,
  Avatar,
  PageHeader,
  FilterToolbar,
  Badge,
  Button,
  Pagination,
  EmptyState,
  ErrorState,
} from "../components/ui";
import { MobileCardList } from "../components/mobile/MobileCardList";
import { TeacherForm } from "../components/forms/TeacherForm";
import { TeacherDetailPanel } from "../components/details/TeacherDetailPanel";
import { useTeachers, type TeacherRow } from "../hooks/useTeachers";

const getTeacherTitle = (
  _email: string,
  role: string,
  jobTitle?: string | null
) => {
  if (jobTitle) return jobTitle;
  if (role === "admin") return "Ban giám hiệu";
  if (role === "staff") return "Nhân viên";
  return "Giáo viên";
};

const getRoleBadge = (row: TeacherRow) => {
  const title =
    row.job_title || getTeacherTitle(row.email, row.role, row.job_title);
  const titleLower = title.toLowerCase();
  const isTeacher =
    row.role === "teacher" ||
    titleLower.includes("giáo viên") ||
    titleLower.includes("gv");

  if (isTeacher) {
    const classes = row.class_teachers
      ?.map((ct: any) => ct.classes?.name)
      .filter(Boolean)
      .join(", ");
    const displayTitle = classes ? `Giáo viên lớp ${classes}` : title;
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] bg-sky-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
        {displayTitle}
      </span>
    );
  }

  switch (row.role) {
    case "admin":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] bg-rose-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
          {title}
        </span>
      );
    case "staff":
    default:
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] bg-purple-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
          {title}
        </span>
      );
  }
};

export function Teachers() {
  const { openPanel } = useSlidePanel();
  const {
    viewMode,
    setViewMode,
    isDeleteDialogOpen,
    setIsDeleteDialogOpen,
    isDeleting,
    selectedTeacher,
    setSelectedTeacher,
    search,
    setSearch,
    selectedRole,
    setSelectedRole,
    selectedClassId,
    setSelectedClassId,
    selectedStatus,
    setSelectedStatus,
    page,
    setPage,
    isImportOpen,
    setIsImportOpen,
    classesList,
    teachersData,
    totalCount,
    isLoading,
    isError,
    formatDate,
    handleResetFilters,
    handleDeleteTeacher,
    handleExportExcel,
    handleImportExcel,
    refetch,
  } = useTeachers();

  const pageSize = 100;

  const handleOpenDetail = (teacherId: string) => {
    openPanel({
      title: "Thông tin chi tiết nhân sự",
      icon: <User size={14} />,
      width: 768,
      component: (
        <TeacherDetailPanel
          teacherId={teacherId}
          classesList={classesList}
          onDeleteSuccess={() => refetch()}
        />
      ),
    });
  };

  const handleCreateTeacher = () => {
    openPanel({
      title: "Thêm nhân sự mới",
      icon: <Plus size={14} />,
      width: 768,
      component: (
        <TeacherForm classesList={classesList} onSuccess={() => refetch()} />
      ),
    });
  };

  const handleEditTeacher = (teacher: any) => {
    openPanel({
      title: "Chỉnh sửa nhân sự",
      icon: <Edit2 size={14} />,
      width: 768,
      component: (
        <TeacherForm
          teacher={teacher}
          classesList={classesList}
          onSuccess={() => refetch()}
        />
      ),
    });
  };

  const tableColumns: TableColumn<any>[] = [
    {
      key: "stt",
      header: "STT",
      width: "60px",
      align: "center",
      render: (_row: any, index: number) => (
        <span className="text-on-surface-variant font-semibold font-inter tabular-nums text-[13px]">
          {(page - 1) * pageSize + index + 1}
        </span>
      ),
    },
    {
      key: "full_name",
      header: "Họ và tên",
      sortable: true,
      render: (row: any) => (
        <div className="flex items-center gap-3">
          <Avatar
            src={row.avatar_url || undefined}
            name={row.full_name}
            size="md"
          />
          <span className="font-bold text-on-surface text-[14px]">
            {row.full_name}
          </span>
        </div>
      ),
    },
    {
      key: "role",
      header: "Chức vụ",
      render: (row: any) => getRoleBadge(row),
    },
    {
      key: "phone",
      header: "Số điện thoại",
      render: (row: any) =>
        row.phone ? (
          <a
            href={`tel:${row.phone}`}
            onClick={(e) => e.stopPropagation()}
            className="text-primary hover:underline font-semibold font-inter tabular-nums text-[13px] select-all"
          >
            {row.phone}
          </a>
        ) : (
          <span className="text-on-surface-variant/40">—</span>
        ),
    },
    {
      key: "date_of_birth",
      header: "Ngày sinh",
      render: (row: any) => (
        <span className="text-on-surface-variant font-inter tabular-nums text-[13px]">
          {formatDate(row.date_of_birth) || (
            <span className="text-on-surface-variant/40">—</span>
          )}
        </span>
      ),
    },
    {
      key: "address",
      header: "Địa chỉ",
      render: (row: any) => (
        <span
          className="text-on-surface-variant text-[13px] line-clamp-1 max-w-[200px]"
          title={row.address}
        >
          {row.address || <span className="text-on-surface-variant/40">—</span>}
        </span>
      ),
    },
    {
      key: "actions" as any,
      header: "Hành động",
      render: (row: any) => (
        <div
          className="flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => handleOpenDetail(row.id)}
            aria-label={`Xem chi tiết ${row.full_name}`}
            className="h-9 w-9 flex items-center justify-center text-primary hover:bg-primary/5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            title="Xem chi tiết"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleEditTeacher(row)}
            aria-label={`Chỉnh sửa ${row.full_name}`}
            className="h-9 w-9 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            title="Sửa thông tin"
          >
            <Edit2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedTeacher(row);
              setIsDeleteDialogOpen(true);
            }}
            aria-label={`Xóa ${row.full_name}`}
            className="h-9 w-9 flex items-center justify-center text-error hover:bg-error/5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            title="Xóa nhân sự"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  const viewModeSwitcher = (
    <div className="bg-surface-container rounded-xl p-1 flex items-center border border-outline-variant/40">
      <button
        type="button"
        onClick={() => setViewMode("table")}
        aria-label="Xem dạng bảng"
        aria-pressed={viewMode === "table"}
        className={cn(
          "h-9 w-9 flex items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          viewMode === "table"
            ? "bg-surface text-primary shadow-xs"
            : "text-on-surface-variant hover:text-on-surface"
        )}
        title="Xem dạng bảng"
      >
        <List className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => setViewMode("grid")}
        aria-label="Xem dạng lưới"
        aria-pressed={viewMode === "grid"}
        className={cn(
          "h-9 w-9 flex items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          viewMode === "grid"
            ? "bg-surface text-primary shadow-xs"
            : "text-on-surface-variant hover:text-on-surface"
        )}
        title="Xem dạng lưới"
      >
        <LayoutGrid className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <div className="animate-in fade-in duration-300 max-w-[1400px] mx-auto pb-32 md:pb-12 pt-2 md:pt-0 space-y-5">
      <PageHeader
        title="Danh sách cán bộ, giáo viên, nhân viên"
        subtitle="Quản lý hồ sơ nhân sự, phân công giảng dạy và trạng thái công tác."
        badge={
          <Badge variant="info">
            <span className="tabular-nums">{totalCount} nhân sự</span>
          </Badge>
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportExcel}
              leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
              className="hidden md:inline-flex"
            >
              Xuất Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsImportOpen(true)}
              leftIcon={<Plus className="w-4 h-4 text-primary" />}
              className="hidden md:inline-flex"
            >
              Nhập Excel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleCreateTeacher}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              <span className="hidden sm:inline">Thêm nhân sự mới</span>
              <span className="sm:hidden">Thêm mới</span>
            </Button>
          </>
        }
      />

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo họ tên, email..."
        hasActiveFilters={
          selectedRole !== "all" ||
          selectedClassId !== "all" ||
          selectedStatus !== "active" ||
          Boolean(search)
        }
        onReset={handleResetFilters}
        actions={<div className="hidden md:block">{viewModeSwitcher}</div>}
      >
        <select
          aria-label="Lọc theo chức vụ"
          value={selectedRole}
          onChange={(e) => setSelectedRole(e.target.value)}
          className="w-full sm:w-auto min-h-11 md:min-h-10 border border-outline-variant rounded-xl px-3.5 py-2 text-sm bg-surface text-on-surface focus:outline-none focus:border-primary transition-colors cursor-pointer font-semibold"
        >
          <option value="all">Tất cả chức vụ</option>
          <option value="bgh">Ban Giám hiệu và văn phòng</option>
          <option value="teacher">Giáo viên</option>
          <option value="kitchen">Tổ bếp</option>
          <option value="maintenance">Kỹ thuật, bảo vệ, lao công</option>
        </select>

        <select
          aria-label="Lọc theo lớp phụ trách"
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="w-full sm:w-auto min-h-11 md:min-h-10 border border-outline-variant rounded-xl px-3.5 py-2 text-sm bg-surface text-on-surface focus:outline-none focus:border-primary transition-colors cursor-pointer font-semibold"
        >
          <option value="all">Tất cả các lớp phụ trách</option>
          {classesList.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo trạng thái làm việc"
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="w-full sm:w-auto min-h-11 md:min-h-10 border border-outline-variant rounded-xl px-3.5 py-2 text-sm bg-surface text-on-surface focus:outline-none focus:border-primary transition-colors cursor-pointer font-semibold"
        >
          <option value="active">Đang làm việc</option>
          <option value="maternity_leave">Đang nghỉ thai sản</option>
          <option value="on_leave">Nghỉ phép</option>
          <option value="inactive">Đã nghỉ việc</option>
        </select>
      </FilterToolbar>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="py-24 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <span className="text-[14px] text-on-surface-variant font-medium">
              Đang tải danh sách nhân sự...
            </span>
          </div>
        </div>
      ) : isError ? (
        <ErrorState onRetry={refetch} />
      ) : teachersData.length === 0 ? (
        <EmptyState
          icon={<Users className="w-10 h-10" />}
          title="Không tìm thấy nhân sự nào"
          description="Vui lòng điều chỉnh từ khóa tìm kiếm hoặc các tiêu chí bộ lọc."
        />
      ) : (
        <>
          {/* Mobile Card List View */}
          <div className="md:hidden">
            <MobileCardList
              items={teachersData.map((row) => {
                const classes = row.class_teachers
                  ?.map((ct: any) => ct.classes?.name)
                  .filter(Boolean)
                  .join(", ");
                return {
                  id: row.id,
                  title: row.full_name,
                  subtitle: row.phone ? `SĐT: ${row.phone}` : row.email,
                  avatar: (
                    <Avatar
                      src={row.avatar_url || undefined}
                      name={row.full_name}
                      size="md"
                    />
                  ),
                  badge: getRoleBadge(row),
                  fields: [
                    {
                      label: "Chức danh",
                      value:
                        row.job_title ||
                        getTeacherTitle(row.email, row.role, row.job_title),
                    },
                    {
                      label: "Lớp phụ trách",
                      value: classes || "Chưa phân công",
                    },
                  ],
                  onClick: () => handleOpenDetail(row.id),
                };
              })}
              emptyMessage="Không tìm thấy nhân sự nào"
            />
          </div>

          {/* Desktop Layout Mode (Grid / Table) */}
          <div className="hidden md:block">
            {viewMode === "grid" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {teachersData.map((row) => {
                  const classes = row.class_teachers
                    ?.map((ct: any) => ct.classes?.name)
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <div
                      key={row.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenDetail(row.id)}
                      onKeyDown={(e) => {
                        if (
                          e.target === e.currentTarget &&
                          (e.key === "Enter" || e.key === " ")
                        ) {
                          e.preventDefault();
                          handleOpenDetail(row.id);
                        }
                      }}
                      className="bg-surface rounded-2xl border border-outline-variant/40 p-5 hover:border-primary/40 hover:shadow-md transition-colors cursor-pointer relative flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Avatar
                            src={row.avatar_url || undefined}
                            name={row.full_name}
                            size="xl"
                          />

                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleEditTeacher(row)}
                              aria-label={`Sửa ${row.full_name}`}
                              className="h-9 w-9 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                              title="Sửa"
                            >
                              <Edit2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTeacher(row);
                                setIsDeleteDialogOpen(true);
                              }}
                              aria-label={`Xóa ${row.full_name}`}
                              className="h-9 w-9 flex items-center justify-center text-error hover:bg-error/5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                              title="Xóa"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-4">
                          <h3 className="font-bold font-inter text-[16px] text-on-surface leading-snug line-clamp-1">
                            {row.full_name}
                          </h3>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {getRoleBadge(row)}
                          </div>
                        </div>

                        <div className="mt-4 space-y-2 border-t border-outline-variant/20 pt-3 text-[12.5px] text-on-surface-variant">
                          {row.phone && (
                            <div className="flex items-center gap-2">
                              <Phone className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                              <span className="font-semibold font-inter tabular-nums select-all">
                                {row.phone}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <Mail className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                            <span className="truncate select-all" title={row.email}>
                              {row.email}
                            </span>
                          </div>
                          {row.date_of_birth && (
                            <div className="flex items-center gap-2">
                              <Calendar className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                              <span className="font-inter tabular-nums">
                                {formatDate(row.date_of_birth)}
                              </span>
                            </div>
                          )}
                          {row.address && (
                            <div className="flex items-start gap-2">
                              <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                              <span className="line-clamp-1" title={row.address}>
                                {row.address}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-outline-variant/20 flex items-center justify-between text-[12px] text-on-surface-variant/80">
                        <span className="font-bold uppercase tracking-wider">
                          Phụ trách lớp
                        </span>
                        <span
                          className={cn(
                            "font-bold truncate max-w-[150px]",
                            classes
                              ? "text-primary"
                              : "italic text-on-surface-variant/50"
                          )}
                        >
                          {classes || "Chưa phân công"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-surface rounded-2xl border border-outline-variant/30 overflow-hidden shadow-xs">
                <Table
                  columns={tableColumns}
                  data={teachersData}
                  rowKey={(row) => row.id}
                  onRowClick={(row) => handleOpenDetail(row.id)}
                  selectable={false}
                />
              </div>
            )}
          </div>

          {/* Shared Pagination across Table, Grid, and Mobile */}
          {totalCount > pageSize && (
            <Pagination
              currentPage={page}
              totalItems={totalCount}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          )}
        </>
      )}

      <ConfirmDialog
        open={isDeleteDialogOpen}
        onClose={() => {
          setIsDeleteDialogOpen(false);
          setSelectedTeacher(null);
        }}
        onConfirm={handleDeleteTeacher}
        title="Xóa nhân viên?"
        message={`Bạn có chắc chắn muốn xóa nhân viên "${selectedTeacher?.full_name}" khỏi hệ thống? Tất cả phân công lớp học của nhân viên này cũng sẽ bị xóa bỏ.`}
        confirmText="Xóa nhân sự"
        cancelText="Hủy"
        variant="danger"
        isConfirming={isDeleting}
      />

      <ExcelImportModal
        open={isImportOpen}
        onClose={() => {
          setIsImportOpen(false);
          refetch();
        }}
        title="Nhập danh sách giáo viên, nhân viên từ Excel"
        templateType="teachers"
        onImport={handleImportExcel}
      />
    </div>
  );
}
export default Teachers;
