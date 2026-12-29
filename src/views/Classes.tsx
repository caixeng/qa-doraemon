import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Home,
  Users,
  Edit2,
  Trash2,
  BookOpen,
  UserCheck,
  LayoutGrid,
  Info,
  List,
  Eye,
} from "lucide-react";
import { cn } from "../lib/utils";
import { api } from "../lib/api";
import { toast } from "../stores/toastStore";
import {
  ConfirmDialog,
  Table,
  type TableColumn,
  useSlidePanel,
  ErrorState,
  EmptyState,
  PageHeader,
  FilterToolbar,
  Button,
} from "../components/ui";
import { MobileCardList } from "../components/mobile/MobileCardList";
import { ClassForm } from "../components/forms/ClassForm";
import { ClassDetailPanel } from "../components/details/ClassDetailPanel";
import { useAppStore } from "../stores/appStore";
import { useAuthStore } from "../stores/authStore";
import type {
  ClassRow,
  AcademicYearRow,
  UserRow,
  ClassTeacherRow,
} from "../types";
import { sortClasses } from "../lib/classUtils";
import { queryKeys } from "../lib/queryKeys";

interface ClassWithRelations extends ClassRow {
  class_teachers?: (Pick<ClassTeacherRow, "teacher_id" | "is_homeroom"> & {
    users?: Pick<UserRow, "full_name">;
  })[];
  students?: { id: string }[];
}

export function Classes() {
  const queryClient = useQueryClient();
  const selectedAcademicYearId = useAppStore(
    (state) => state.selectedAcademicYearId
  );
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "admin";
  const { openPanel } = useSlidePanel();

  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedClass, setSelectedClass] =
    useState<ClassWithRelations | null>(null);
  const [search, setSearch] = useState("");

  const { data: yearsResponse } = useQuery({
    queryKey: ["academic-years-list"],
    queryFn: () =>
      api.getAll<AcademicYearRow>("academic_years", { page: 1, pageSize: 100 }),
  });
  const currentYearName =
    yearsResponse?.data?.data?.find((y) => y.id === selectedAcademicYearId)
      ?.name || "Năm học hiện tại";

  const { data: teachersResponse } = useQuery({
    queryKey: ["teachers-only-list"],
    queryFn: () =>
      api.getAll<UserRow>(
        "users",
        { page: 1, pageSize: 100 },
        { filters: { role: "teacher", is_active: true } }
      ),
  });
  const teachersList = teachersResponse?.data?.data || [];

  const {
    data: classesResponse,
    isLoading: isLoadingClasses,
    isError: isErrorClasses,
    refetch: refetchClasses,
  } = useQuery({
    queryKey: queryKeys.classes.list(selectedAcademicYearId || undefined),
    queryFn: () => {
      if (!selectedAcademicYearId) {
        return { data: { data: [], count: 0 }, error: null, count: 0 };
      }
      return api.getAll<ClassWithRelations>(
        "classes",
        { page: 1, pageSize: 100, sortBy: "name", sortOrder: "asc" },
        { filters: { academic_year_id: selectedAcademicYearId } },
        "*, class_teachers(teacher_id, is_homeroom, users(full_name)), students(id)"
      );
    },
    enabled: !!selectedAcademicYearId,
  });
  const rawClasses = classesResponse?.data?.data || [];
  const classes = sortClasses(rawClasses);

  const filteredClasses = classes.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.room_number?.toLowerCase().includes(search.toLowerCase())
  );

  const confirmDelete = async () => {
    if (!selectedClass) return;
    setIsDeleting(true);
    try {
      const res = await api.remove("classes", selectedClass.id);
      if (res.error) throw new Error(res.error);

      toast.success("Xóa lớp học thành công!");
      queryClient.invalidateQueries({ queryKey: queryKeys.classes.all });
      setIsDeleteDialogOpen(false);
    } catch (err) {
      toast.error(
        "Lỗi khi xóa lớp học",
        err instanceof Error ? err.message : "Lỗi hệ thống"
      );
    } finally {
      setIsDeleting(false);
      setSelectedClass(null);
    }
  };

  const handleOpenDetail = (classId: string) => {
    openPanel({
      title: "Chi tiết lớp học",
      icon: <BookOpen size={14} />,
      width: 850,
      component: (
        <ClassDetailPanel
          classId={classId}
          teachersList={teachersList}
          classesList={classes}
          onDeleteSuccess={() => refetchClasses()}
        />
      ),
    });
  };

  const handleCreateClass = () => {
    openPanel({
      title: "Tạo lớp học mới",
      icon: <Plus size={14} />,
      width: 768,
      component: (
        <ClassForm
          teachersList={teachersList}
          onSuccess={() => refetchClasses()}
        />
      ),
    });
  };

  const handleEditClass = (c: ClassWithRelations) => {
    openPanel({
      title: "Chỉnh sửa lớp học",
      icon: <Edit2 size={14} />,
      width: 768,
      component: (
        <ClassForm
          classData={c}
          teachersList={teachersList}
          onSuccess={() => refetchClasses()}
        />
      ),
    });
  };

  const getGradeBadge = (grade: string) => {
    switch (grade) {
      case "nha_tre":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] bg-amber-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
            Khối Nhà trẻ
          </span>
        );
      case "mam":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] bg-emerald-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
            Khối Mầm
          </span>
        );
      case "choi":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] bg-sky-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
            Khối Chồi
          </span>
        );
      case "la":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] bg-indigo-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
            Khối Lá
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] bg-slate-600 text-white font-extrabold tracking-wide shadow-2xs select-none">
            Khối {grade}
          </span>
        );
    }
  };

  const tableColumns: TableColumn<ClassWithRelations>[] = [
    {
      key: "name",
      header: "Tên lớp học",
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <span className="font-bold text-on-surface text-[14px]">
            {row.name}
          </span>
        </div>
      ),
    },
    {
      key: "grade_level",
      header: "Khối lớp",
      render: (row) => getGradeBadge(row.grade_level),
    },
    {
      key: "room_number",
      header: "Phòng học",
      render: (row) =>
        row.room_number || <span className="text-on-surface-variant/40">—</span>,
    },
    {
      key: "capacity",
      header: "Sĩ số",
      render: (row) => (
        <span className="font-semibold font-inter tabular-nums text-on-surface">
          {row.students?.length || 0} / {row.capacity} trẻ
        </span>
      ),
    },
    {
      key: "homeroom_teacher",
      header: "Giáo viên chủ nhiệm",
      render: (row) => {
        const homeroom = row.class_teachers?.find((ct) => ct.is_homeroom)?.users
          ?.full_name;
        return homeroom ? (
          <span className="font-semibold text-primary flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" /> {homeroom}
          </span>
        ) : (
          <span className="text-on-surface-variant/50 italic">
            Chưa phân công
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Thao tác",
      render: (row) => (
        <div
          className="flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => handleOpenDetail(row.id)}
            aria-label={`Xem chi tiết lớp ${row.name}`}
            className="h-9 w-9 flex items-center justify-center text-primary hover:bg-primary/5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            title="Xem chi tiết"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => handleEditClass(row)}
                aria-label={`Sửa lớp ${row.name}`}
                className="h-9 w-9 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                title="Sửa lớp"
              >
                <Edit2 className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedClass(row);
                  setIsDeleteDialogOpen(true);
                }}
                aria-label={`Xóa lớp ${row.name}`}
                className="h-9 w-9 flex items-center justify-center text-error hover:bg-error/5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                title="Xóa lớp"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  const viewModeSwitcher = (
    <div className="bg-surface-container rounded-xl p-1 flex items-center border border-outline-variant/40 select-none">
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
    </div>
  );

  return (
    <div className="animate-in fade-in duration-300 max-w-[1400px] mx-auto pb-32 md:pb-12 space-y-5 pt-2 md:pt-0">
      <PageHeader
        title="Quản lý Lớp học"
        subtitle={`Danh sách các lớp học, phân công giáo viên và quản lý học sinh theo lớp năm học ${currentYearName}.`}
        actions={
          isAdmin ? (
            <Button
              type="button"
              size="sm"
              onClick={handleCreateClass}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              <span className="hidden sm:inline">Tạo lớp mới</span>
              <span className="sm:hidden">Tạo lớp</span>
            </Button>
          ) : undefined
        }
      />

      {!selectedAcademicYearId ? (
        <EmptyState
          icon={<Info className="w-10 h-10" />}
          title="Chưa chọn năm học"
          description="Vui lòng cấu hình hoặc chọn năm học để quản lý lớp học."
        />
      ) : (
        <div className="w-full space-y-5">
          <FilterToolbar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Tìm theo tên lớp, phòng học..."
            hasActiveFilters={Boolean(search)}
            onReset={() => setSearch("")}
            actions={<div className="hidden md:block">{viewModeSwitcher}</div>}
          />

          {isLoadingClasses ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-3xl bg-surface-container-low animate-pulse"
                />
              ))}
            </div>
          ) : isErrorClasses ? (
            <ErrorState onRetry={refetchClasses} />
          ) : filteredClasses.length === 0 ? (
            <EmptyState
              icon={<Home className="w-10 h-10" />}
              title="Không tìm thấy lớp học nào"
              description="Không có lớp học nào khớp với từ khóa tìm kiếm hiện tại."
            />
          ) : (
            <>
              <div className="md:hidden">
                <MobileCardList
                  items={filteredClasses.map((c) => {
                    const homeroom =
                      c.class_teachers?.find((ct) => ct.is_homeroom)?.users
                        ?.full_name || "Chưa phân công";
                    const studentCount = c.students?.length || 0;
                    return {
                      id: c.id,
                      title: c.name,
                      subtitle: `Phòng: ${c.room_number || "---"} • Sức chứa: ${c.capacity} trẻ`,
                      badge: getGradeBadge(c.grade_level),
                      fields: [
                        { label: "Chủ nhiệm", value: homeroom },
                        {
                          label: "Sĩ số",
                          value: `${studentCount} / ${c.capacity} trẻ`,
                        },
                      ],
                      onClick: () => handleOpenDetail(c.id),
                    };
                  })}
                  emptyMessage="Không tìm thấy lớp học nào"
                />
              </div>

              <div className="hidden md:block">
                {viewMode === "grid" ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredClasses.map((c) => {
                      const homeroom =
                        c.class_teachers?.find((ct) => ct.is_homeroom)?.users
                          ?.full_name || "Chưa phân công";
                      const studentCount = c.students?.length || 0;

                      return (
                        <div
                          key={c.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleOpenDetail(c.id)}
                          onKeyDown={(e) => {
                            if (
                              e.target === e.currentTarget &&
                              (e.key === "Enter" || e.key === " ")
                            ) {
                              e.preventDefault();
                              handleOpenDetail(c.id);
                            }
                          }}
                          className="bg-surface border border-outline-variant/40 rounded-2xl p-5 shadow-xs hover:border-primary/40 hover:shadow-md transition-colors relative flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              {getGradeBadge(c.grade_level)}
                              <h3 className="font-bold font-inter text-[18px] text-on-surface mt-2">
                                {c.name}
                              </h3>
                              <p className="text-xs text-on-surface-variant font-medium mt-1 font-inter tabular-nums">
                                Phòng: <strong>{c.room_number || "---"}</strong> | Sức chứa:{" "}
                                <strong>{c.capacity}</strong> trẻ
                              </p>
                            </div>

                            {isAdmin && (
                              <div
                                className="flex items-center gap-1 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleEditClass(c)}
                                  aria-label={`Sửa lớp ${c.name}`}
                                  className="h-9 w-9 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                                  title="Sửa lớp"
                                >
                                  <Edit2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedClass(c);
                                    setIsDeleteDialogOpen(true);
                                  }}
                                  aria-label={`Xóa lớp ${c.name}`}
                                  className="h-9 w-9 flex items-center justify-center text-error hover:bg-error/5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                                  title="Xóa lớp"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="border-t border-outline-variant/20 pt-4 mt-4 flex items-center justify-between text-xs font-semibold text-on-surface-variant">
                            <span className="flex items-center gap-1.5 min-w-0 truncate">
                              <UserCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                              <span className="truncate">CN: {homeroom}</span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0 font-inter tabular-nums">
                              <Users className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                              {studentCount} trẻ
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <Table
                    className="rounded-2xl border border-outline-variant/30 shadow-sm bg-surface"
                    columns={tableColumns}
                    data={filteredClasses}
                    rowKey={(row) => row.id}
                    onRowClick={(row) => handleOpenDetail(row.id)}
                    emptyTitle="Không tìm thấy lớp học"
                    emptyDescription="Không có lớp học nào khớp với bộ lọc."
                  />
                )}
              </div>
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={confirmDelete}
        title="Xóa lớp học?"
        message={`Bạn có chắc chắn muốn xóa lớp học "${selectedClass?.name}"? Mọi phân công giáo viên sẽ bị hủy bỏ. Học sinh trong lớp sẽ không còn thuộc lớp này.`}
        confirmText="Xóa lớp học"
        cancelText="Hủy"
        variant="danger"
        isConfirming={isDeleting}
      />
    </div>
  );
}
