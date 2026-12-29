import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plus, Award, Calendar, Eye } from "lucide-react";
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
import { EvaluationForm } from "../components/forms/EvaluationForm";
import { EvaluationDetailPanel } from "../components/details/EvaluationDetailPanel";
import { MobileCardList } from "../components/mobile/MobileCardList";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useClassesList } from "../hooks/useClassesList";
import { useAuthStore } from "../stores/authStore";

export function Evaluations({ classId }: { classId?: string }) {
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
    queryKey: ["evals-students-list-full", selectedClassId, debouncedSearch],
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
      const { data: evalsData } = await api.getAll<any>(
        "student_evaluations",
        { page: 1, pageSize: 1000, sortBy: "evaluation_date", sortOrder: "desc" },
        { filters: { student_id: studentIds } }
      );

      const evalsList = evalsData?.data || [];

      const studentsWithLatestEval = studentsData.map((student: any) => {
        const latest = evalsList.find((e: any) => e.student_id === student.id);
        return {
          ...student,
          latest_evaluation: latest || null,
        };
      });

      return {
        data: {
          data: studentsWithLatestEval,
          count: studentsWithLatestEval.length,
        },
        error: null,
        count: studentsWithLatestEval.length,
      };
    },
  });
  const students = studentsResponse?.data?.data || [];

  const handleOpenDetail = (studentId: string) => {
    openPanel({
      title: "Đánh giá phát triển học sinh",
      icon: <Award size={14} />,
      width: 800,
      component: (
        <EvaluationDetailPanel
          studentId={studentId}
          studentsList={students}
          onUpdateSuccess={() => refetchStudents()}
          readOnly={!canEdit}
        />
      ),
    });
  };

  const handleCreateEvaluation = () => {
    openPanel({
      title: "Tạo phiếu đánh giá mới",
      icon: <Plus size={14} />,
      width: 768,
      component: (
        <EvaluationForm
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
      key: "period",
      header: "Kỳ đánh giá gần nhất",
      render: (row: any) => {
        const val = row.latest_evaluation?.period;
        const date = row.latest_evaluation?.evaluation_date;
        return val ? (
          <span className="font-semibold font-inter tabular-nums text-[13px] text-on-surface flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />{" "}
            {val} ({new Date(date).toLocaleDateString("vi-VN")})
          </span>
        ) : (
          <span className="text-on-surface-variant/50 italic">
            Chưa đánh giá
          </span>
        );
      },
    },
    {
      key: "score_average",
      header: "Điểm TB 5 mặt",
      render: (row: any) => {
        const evalObj = row.latest_evaluation;
        if (!evalObj)
          return <span className="text-on-surface-variant/40">—</span>;

        const sum =
          Number(evalObj.physical_score || 0) +
          Number(evalObj.cognitive_score || 0) +
          Number(evalObj.language_score || 0) +
          Number(evalObj.social_score || 0) +
          Number(evalObj.aesthetic_score || 0);
        const avg = (sum / 5).toFixed(1);

        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[12px] bg-primary/10 border border-primary/20 text-primary font-bold font-inter tabular-nums">
            {avg} / 5
          </span>
        );
      },
    },
    {
      key: "overall_comment",
      header: "Nhận xét chung",
      render: (row: any) => {
        const val = row.latest_evaluation?.overall_comment;
        return val ? (
          <span
            className="text-xs text-on-surface-variant line-clamp-1 max-w-[250px] font-semibold"
            title={val}
          >
            "{val}"
          </span>
        ) : (
          <span className="text-on-surface-variant/30">—</span>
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
            <Eye className="w-4 h-4" aria-hidden="true" /> Đánh giá chi tiết
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="animate-in fade-in duration-300 max-w-[1400px] mx-auto pb-24 md:pb-12 space-y-5">
      {!classId ? (
        <PageHeader
          title="Đánh giá Phát triển Trẻ"
          subtitle="Lập phiếu đánh giá định kỳ cho học sinh trên 5 lĩnh vực năng lực cốt lõi theo tiêu chuẩn của Bộ Giáo dục."
          icon={<Award className="w-5 h-5" />}
          actions={
            canEdit ? (
              <Button
                type="button"
                size="sm"
                onClick={handleCreateEvaluation}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Tạo phiếu đánh giá
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-on-surface-variant uppercase tracking-wider font-inter">
            Đánh giá phát triển lớp
          </h3>
          {canEdit && (
            <Button
              type="button"
              size="sm"
              onClick={handleCreateEvaluation}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Tạo phiếu đánh giá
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
            {classesList.map((c: any) => (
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
                const evalObj = row.latest_evaluation;
                let avg = null;
                if (evalObj) {
                  const sum =
                    Number(evalObj.physical_score || 0) +
                    Number(evalObj.cognitive_score || 0) +
                    Number(evalObj.language_score || 0) +
                    Number(evalObj.social_score || 0) +
                    Number(evalObj.aesthetic_score || 0);
                  avg = (sum / 5).toFixed(1);
                }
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
                  badge: avg ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-primary/10 text-primary font-inter tabular-nums">
                      {avg}/5 điểm
                    </span>
                  ) : undefined,
                  fields: [
                    {
                      label: "Kỳ đánh giá",
                      value: evalObj?.period
                        ? `${evalObj.period} (${new Date(evalObj.evaluation_date).toLocaleDateString("vi-VN")})`
                        : "Chưa đánh giá",
                    },
                    {
                      label: "Nhận xét",
                      value: evalObj?.overall_comment ? (
                        <span className="text-on-surface-variant font-medium line-clamp-1">
                          "{evalObj.overall_comment}"
                        </span>
                      ) : (
                        "—"
                      ),
                    },
                  ],
                  onClick: () => handleOpenDetail(row.id),
                };
              })}
              emptyMessage="Không tìm thấy dữ liệu đánh giá học sinh nào"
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
              emptyTitle="Không tìm thấy dữ liệu đánh giá"
              emptyDescription="Không có dữ liệu học sinh nào khớp với bộ lọc lớp học hoặc từ khóa tìm kiếm."
            />
          </div>
        </>
      )}
    </div>
  );
}
