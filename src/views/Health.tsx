import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Plus,
  Heart,
  Ruler,
  Scale,
  Eye,
  ShieldAlert,
} from "lucide-react";
import { cn } from "../lib/utils";
import { api } from "../lib/api";
import {
  useSlidePanel,
  Table,
  type TableColumn,
  ErrorState,
  Avatar,
  PageHeader,
  FilterToolbar,
  Button,
} from "../components/ui";
import { HealthRecordForm } from "../components/forms/HealthRecordForm";
import { HealthRecordDetailPanel } from "../components/details/HealthRecordDetailPanel";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useClassesList } from "../hooks/useClassesList";
import { MobileCardList } from "../components/mobile/MobileCardList";
import { useAuthStore } from "../stores/authStore";

export function Health({ classId }: { classId?: string }) {
  const { openPanel } = useSlidePanel();
  const [searchParams] = useSearchParams();
  const urlClassId = searchParams.get("classId") || undefined;
  const user = useAuthStore((s) => s.user);
  const canEdit = user?.role === "admin" || user?.role === "teacher";

  const [selectedClassId, setSelectedClassId] = useState<string>(
    classId || urlClassId || "all"
  );
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);

  const { classesList } = useClassesList();

  useEffect(() => {
    if (classId) {
      setSelectedClassId(classId);
    } else if (urlClassId) {
      setSelectedClassId(urlClassId);
    } else if (selectedClassId === "all" && classesList.length > 0) {
      setSelectedClassId(classesList[0].id);
    }
  }, [classesList, classId, urlClassId]);

  const {
    data: studentsResponse,
    isLoading: isLoadingStudents,
    isError: isErrorStudents,
    refetch: refetchStudents,
  } = useQuery({
    queryKey: ["health-students-list-full", selectedClassId, debouncedSearch],
    queryFn: async () => {
      const filters: Record<string, any> = { status: "active" };
      if (selectedClassId !== "all") {
        filters.class_id = selectedClassId;
      }

      const studentRes = await api.getAll<any>(
        "students",
        { page: 1, pageSize: 200, sortBy: "full_name", sortOrder: "asc" },
        {
          search: debouncedSearch || undefined,
          filters: Object.keys(filters).length > 0 ? filters : undefined,
        },
        "*, classes(name)"
      );

      const studentsData = studentRes.data?.data || [];
      if (studentsData.length === 0)
        return { data: { data: [], count: 0 }, error: null, count: 0 };

      const studentIds = studentsData.map((s: any) => s.id);
      const { data: recordsData } = await api.getAll<any>(
        "health_records",
        { page: 1, pageSize: 1000, sortBy: "record_date", sortOrder: "desc" },
        { filters: { student_id: studentIds } }
      );

      const recordsList = recordsData?.data || [];

      const studentsWithLatestRecord = studentsData.map((student: any) => {
        const latest = recordsList.find((r: any) => r.student_id === student.id);
        return {
          ...student,
          latest_health_record: latest || null,
        };
      });

      return {
        data: {
          data: studentsWithLatestRecord,
          count: studentsWithLatestRecord.length,
        },
        error: null,
        count: studentsWithLatestRecord.length,
      };
    },
  });
  const students = studentsResponse?.data?.data || [];

  const handleOpenDetail = (studentId: string) => {
    openPanel({
      title: "Hồ sơ sức khỏe học sinh",
      icon: <Heart size={14} />,
      width: 800,
      component: (
        <HealthRecordDetailPanel
          studentId={studentId}
          studentsList={students}
          onUpdateSuccess={() => refetchStudents()}
          readOnly={!canEdit}
        />
      ),
    });
  };

  const handleCreateRecord = () => {
    openPanel({
      title: "Thêm lượt khám sức khỏe",
      icon: <Plus size={14} />,
      width: 768,
      component: (
        <HealthRecordForm
          studentsList={students}
          onSuccess={() => refetchStudents()}
        />
      ),
    });
  };

  const tableColumns: TableColumn<any>[] = [
    {
      key: "student",
      header: "Học sinh",
      render: (row: any) => (
        <div className="flex items-center gap-3">
          <Avatar
            src={row.profile_image_url || undefined}
            name={row.full_name}
            size="sm"
          />
          <div>
            <p className="font-bold text-[14px] text-on-surface leading-tight font-inter">
              {row.full_name}
            </p>
            <p className="text-[12px] font-semibold text-on-surface-variant/70 uppercase tracking-widest mt-0.5 select-all">
              {row.student_code}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "class",
      header: "Lớp",
      render: (row: any) => (
        <span className="font-semibold text-[13px] text-on-surface-variant">
          {row.classes?.name || "Chưa xếp lớp"}
        </span>
      ),
    },
    {
      key: "height",
      header: "Chiều cao gần nhất",
      render: (row: any) => {
        const val = row.latest_health_record?.height_cm;
        return val ? (
          <span className="font-semibold font-inter tabular-nums text-[13px] text-on-surface flex items-center gap-1">
            <Ruler className="w-3.5 h-3.5 text-sky-500" aria-hidden="true" />{" "}
            {val} cm
          </span>
        ) : (
          <span className="text-on-surface-variant/40">—</span>
        );
      },
    },
    {
      key: "weight",
      header: "Cân nặng gần nhất",
      render: (row: any) => {
        const val = row.latest_health_record?.weight_kg;
        return val ? (
          <span className="font-semibold font-inter tabular-nums text-[13px] text-on-surface flex items-center gap-1">
            <Scale className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />{" "}
            {val} kg
          </span>
        ) : (
          <span className="text-on-surface-variant/40">—</span>
        );
      },
    },
    {
      key: "health_status",
      header: "Tình trạng sức khỏe",
      render: (row: any) => {
        const val = row.latest_health_record?.health_status;
        return val ? (
          <span
            className={cn(
              "inline-flex items-center px-2 py-0.5 rounded text-[12px] font-extrabold tracking-wide shadow-2xs select-none",
              val === "Bình thường"
                ? "bg-emerald-600 text-white"
                : "bg-amber-500 text-white"
            )}
          >
            {val}
          </span>
        ) : (
          <span className="text-on-surface-variant/40">—</span>
        );
      },
    },
    {
      key: "special_notes",
      header: "Lưu ý y tế",
      render: (row: any) => {
        const hasWarning = row.allergies || row.medical_notes;
        return hasWarning ? (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] bg-rose-600 text-white font-extrabold tracking-wide shadow-2xs max-w-[150px] truncate select-none"
            title={row.allergies || row.medical_notes}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
            {row.allergies || row.medical_notes}
          </span>
        ) : (
          <span className="text-on-surface-variant/50 italic text-xs font-semibold">
            Bình thường
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Thao tác",
      render: (row: any) => (
        <div
          className="flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => handleOpenDetail(row.id)}
            className="text-primary hover:bg-primary-container/30 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1 text-[13px] font-bold border border-transparent hover:border-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <Eye className="w-4 h-4" aria-hidden="true" /> Xem hồ sơ y tế
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="animate-in fade-in duration-300 max-w-[1400px] mx-auto pb-24 md:pb-12 space-y-5">
      {!classId ? (
        <PageHeader
          title="Sức khỏe & Phát triển"
          subtitle="Theo dõi chiều cao, cân nặng, lịch sử tiêm chủng và ghi chú y tế của trẻ theo định kỳ."
          icon={<Heart className="w-5 h-5" />}
          actions={
            canEdit ? (
              <Button
                type="button"
                size="sm"
                onClick={handleCreateRecord}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Ghi nhận lượt khám
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-on-surface-variant uppercase tracking-wider font-inter">
            Sức khỏe học sinh lớp
          </h3>
          {canEdit && (
            <Button
              type="button"
              size="sm"
              onClick={handleCreateRecord}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Ghi nhận lượt khám
            </Button>
          )}
        </div>
      )}

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên học sinh..."
        hasActiveFilters={Boolean(search)}
        onReset={() => setSearch("")}
      >
        {!classId && (
          <select
            aria-label="Lọc theo lớp học"
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full sm:w-auto min-h-11 md:min-h-10 border border-outline-variant rounded-xl px-3.5 py-2 text-sm bg-surface text-on-surface focus:outline-none focus:border-primary transition-colors cursor-pointer font-semibold"
          >
            <option value="all">Tất cả lớp</option>
            {classesList.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.name}
              </option>
            ))}
          </select>
        )}
      </FilterToolbar>

      {isErrorStudents ? (
        <ErrorState onRetry={refetchStudents} />
      ) : (
        <>
          <div className="md:hidden">
            <MobileCardList
              items={students.map((row: any) => {
                const rec = row.latest_health_record;
                const status = rec?.health_status;
                const hasWarning = row.allergies || row.medical_notes;
                return {
                  id: row.id,
                  title: row.full_name,
                  subtitle: `Mã: ${row.student_code || "—"} • Lớp: ${row.classes?.name || "Chưa xếp lớp"}`,
                  avatar: (
                    <Avatar
                      src={row.profile_image_url || undefined}
                      name={row.full_name}
                      size="md"
                    />
                  ),
                  badge: status ? (
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide",
                        status === "Bình thường"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      )}
                    >
                      {status}
                    </span>
                  ) : undefined,
                  fields: [
                    {
                      label: "Chiều cao",
                      value: rec?.height_cm ? `${rec.height_cm} cm` : "—",
                    },
                    {
                      label: "Cân nặng",
                      value: rec?.weight_kg ? `${rec.weight_kg} kg` : "—",
                    },
                    {
                      label: "Lưu ý y tế",
                      value: hasWarning ? (
                        <span className="text-rose-600 font-bold truncate block max-w-[180px]">
                          {row.allergies || row.medical_notes}
                        </span>
                      ) : (
                        <span className="text-on-surface-variant/60">
                          Bình thường
                        </span>
                      ),
                    },
                  ],
                  onClick: () => handleOpenDetail(row.id),
                };
              })}
              emptyMessage="Không tìm thấy dữ liệu sức khỏe học sinh nào"
            />
          </div>

          <div className="hidden md:block">
            <Table
              className="rounded-2xl border border-outline-variant/30 shadow-sm bg-surface"
              columns={tableColumns}
              data={students}
              rowKey={(row) => row.id}
              onRowClick={(row) => handleOpenDetail(row.id)}
              loading={isLoadingStudents}
              emptyTitle="Không tìm thấy dữ liệu sức khỏe"
              emptyDescription="Không có dữ liệu học sinh nào khớp với bộ lọc lớp học hoặc từ khóa tìm kiếm."
            />
          </div>
        </>
      )}
    </div>
  );
}
