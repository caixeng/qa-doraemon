import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  TrendingUp,
  ClipboardList,
  Edit2,
  Trash2,
  BookOpen,
  UserCheck,
  UtensilsCrossed,
  CalendarRange,
  Heart,
  Award,
  ArrowUpRight,
} from "lucide-react";
import { api } from "../../lib/api";
import { useSlidePanel } from "../../context/SlidePanelContext";
import { ClassForm } from "../forms/ClassForm";
import { Button, ConfirmDialog, Tabs } from "../ui";
import { toast } from "../../stores/toastStore";
import { useAuthStore } from "../../stores/authStore";
import type { ClassRow, StudentRow } from "../../types";

import { ClassStudentsTab } from "./class/ClassStudentsTab";
import { ClassRollCallTab } from "./class/ClassRollCallTab";
import { ClassAttendanceStats } from "./class/ClassAttendanceStats";

interface ClassWithTeachers extends ClassRow {
  class_teachers?: {
    teacher_id: string;
    is_homeroom: boolean;
    users?: { full_name: string };
  }[];
}

interface ClassDetailPanelProps {
  classId: string;
  teachersList: { id: string; full_name: string }[];
  classesList: { id: string; name: string; grade_level: string }[];
  onDeleteSuccess?: () => void;
}

export const ClassDetailPanel: React.FC<ClassDetailPanelProps> = ({
  classId,
  teachersList,
  classesList,
  onDeleteSuccess,
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { openPanel, closePanel } = useSlidePanel();
  const user = useAuthStore((state) => state.user);
  const currentUserId = user?.id || null;
  const isAdmin = user?.role === "admin";

  // 3 focused tabs (Cognitive Load <= 4)
  const [activeTab, setActiveTab] = useState<
    "students" | "rollcall" | "attendance"
  >("students");
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(
    new Set()
  );

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const { data: classResponse, isLoading: isLoadingClass } = useQuery({
    queryKey: ["class-detail", classId],
    queryFn: () =>
      api.getById(
        "classes",
        classId,
        "*, class_teachers(id, teacher_id, is_homeroom, users(full_name))"
      ),
  });
  const activeClass = classResponse?.data as ClassWithTeachers | undefined;

  const {
    data: studentsResponse,
    isLoading: isLoadingStudents,
    refetch: refetchStudents,
  } = useQuery({
    queryKey: ["students-in-class", classId],
    queryFn: () =>
      api.getAll<StudentRow>(
        "students",
        { page: 1, pageSize: 200, sortBy: "full_name", sortOrder: "asc" },
        { filters: { class_id: classId, status: "active" } }
      ),
    enabled: !!classId,
  });
  const students = studentsResponse?.data?.data || [];

  useEffect(() => {
    setSelectedStudentIds(new Set());
  }, [classId, activeTab]);

  const handleEdit = () => {
    if (!activeClass) return;
    openPanel({
      title: "Chỉnh sửa lớp học",
      icon: <Edit2 size={14} />,
      width: 768,
      component: (
        <ClassForm
          classData={activeClass}
          teachersList={teachersList}
          onSuccess={() => {
            queryClient.invalidateQueries({
              queryKey: ["class-detail", classId],
            });
            queryClient.invalidateQueries({ queryKey: ["classes-list"] });
          }}
        />
      ),
    });
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await api.remove("classes", classId);
      if (res.error) throw new Error(res.error);
      toast.success("Xóa lớp học thành công!");
      queryClient.invalidateQueries({ queryKey: ["classes-list"] });
      setIsDeleteDialogOpen(false);
      closePanel();
      if (onDeleteSuccess) onDeleteSuccess();
    } catch (err) {
      console.error(err);
      toast.error(
        "Lỗi khi xóa lớp học",
        err instanceof Error ? err.message : "Lỗi hệ thống"
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const getGradeLabel = (grade: string) => {
    switch (grade) {
      case "nha_tre":
        return "Nhà trẻ";
      case "mam":
        return "Mầm";
      case "choi":
        return "Chồi";
      case "la":
        return "Lá";
      default:
        return grade;
    }
  };

  const getInitials = (name: string) => {
    if (!name) return "HS";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return (
        parts[parts.length - 2][0] + parts[parts.length - 1][0]
      ).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const handleJumpToModule = (path: string) => {
    closePanel();
    navigate(`${path}?classId=${encodeURIComponent(classId)}`);
  };

  if (isLoadingClass) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-20 animate-pulse space-y-4">
        <div className="w-16 h-16 bg-surface-container rounded-full" />
        <div className="h-4 bg-surface-container rounded w-1/3" />
        <div className="h-3 bg-surface-container rounded w-1/4" />
      </div>
    );
  }

  if (!activeClass) {
    return (
      <div className="p-8 text-center text-on-surface-variant italic">
        Không tìm thấy thông tin lớp học.
      </div>
    );
  }

  const quickModuleLinks = [
    { path: "/nutrition", label: "Thực đơn", icon: UtensilsCrossed },
    { path: "/weekly-plans", label: "Kế hoạch tuần", icon: CalendarRange },
    { path: "/health", label: "Sức khỏe", icon: Heart },
    { path: "/evaluations", label: "Đánh giá", icon: Award },
  ];

  return (
    <div className="flex flex-col h-full bg-surface-container-low select-none">
      {/* DETAIL HEADER */}
      <div className="px-6 py-5 bg-surface border-b border-outline-variant/30 flex items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 bg-primary/10 rounded-2xl overflow-hidden border border-primary/20 shrink-0 flex items-center justify-center text-primary">
            <BookOpen className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[18px] font-bold text-on-surface leading-tight font-playfair italic">
                Lớp {activeClass.name}
              </h2>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[12px] bg-secondary-container/50 text-on-secondary-container border border-outline-variant/20 font-bold uppercase tracking-wider">
                Khối {getGradeLabel(activeClass.grade_level)}
              </span>
            </div>
            <p className="text-[12px] text-on-surface-variant font-medium mt-1 font-inter tabular-nums">
              Phòng: {activeClass.room_number || "---"} • Sức chứa:{" "}
              {students.length}/{activeClass.capacity} trẻ
            </p>
          </div>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              onClick={handleEdit}
              variant="outline"
              size="sm"
              aria-label="Chỉnh sửa lớp học"
              title="Chỉnh sửa lớp"
            >
              <Edit2 className="w-4 h-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              onClick={() => setIsDeleteDialogOpen(true)}
              variant="outline"
              size="sm"
              aria-label="Xóa lớp học"
              className="border-error/30 hover:bg-error-container/40 text-error"
              title="Xóa lớp"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      {/* Teachers in charge + Quick module links */}
      <div className="px-6 py-3.5 bg-surface-container-low border-b border-outline-variant/25 space-y-3 shrink-0">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11.5px] font-extrabold uppercase tracking-wider text-on-surface-variant/80">
            Giáo viên phụ trách lớp
          </span>
          <div className="flex flex-wrap gap-2">
            {activeClass.class_teachers?.map((ct) => (
              <div
                key={ct.teacher_id}
                className="flex items-center gap-1.5 bg-surface border border-outline-variant/40 px-3 py-1.5 rounded-xl text-xs font-semibold text-on-surface"
              >
                <UserCheck className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                <span>{ct.users?.full_name}</span>
                {ct.is_homeroom && (
                  <span className="text-[11px] bg-primary/10 text-primary border border-primary/20 px-1.5 py-0.5 rounded font-bold uppercase ml-1">
                    Chủ nhiệm
                  </span>
                )}
              </div>
            ))}
            {(!activeClass.class_teachers ||
              activeClass.class_teachers.length === 0) && (
              <span className="text-xs text-on-surface-variant/70 italic py-1">
                Chưa phân công giáo viên giảng dạy cho lớp này.
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-variant/20">
          <span className="text-[11.5px] font-bold text-on-surface-variant mr-1">
            Mở nhanh phân hệ lớp:
          </span>
          {quickModuleLinks.map(({ path, label, icon: Icon }) => (
            <button
              key={path}
              type="button"
              onClick={() => handleJumpToModule(path)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface hover:bg-primary-container hover:text-primary border border-outline-variant/40 text-xs font-semibold text-on-surface transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
              <ArrowUpRight className="w-3 h-3 opacity-60" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      {/* 3 Core Tabs */}
      <div className="px-4 bg-surface border-b border-outline-variant/25 shrink-0">
        <Tabs
          ariaLabel="Danh mục chi tiết lớp học"
          tabs={[
            {
              id: "students",
              label: `Học sinh (${students.length})`,
              icon: <Users className="w-4 h-4" aria-hidden="true" />,
            },
            {
              id: "rollcall",
              label: "Điểm danh ngày",
              icon: <ClipboardList className="w-4 h-4" aria-hidden="true" />,
            },
            {
              id: "attendance",
              label: "Thống kê chuyên cần",
              icon: <TrendingUp className="w-4 h-4" aria-hidden="true" />,
            },
          ]}
          activeTab={activeTab}
          onChange={(id) =>
            setActiveTab(id as "students" | "rollcall" | "attendance")
          }
          className="border-b-0"
        />
      </div>

      {/* TAB CONTENT */}
      <div className="flex-1 overflow-y-auto p-5 md:p-6">
        {activeTab === "students" && (
          <ClassStudentsTab
            classId={classId}
            className={activeClass.name}
            students={students}
            isLoadingStudents={isLoadingStudents}
            classesList={classesList}
            selectedStudentIds={selectedStudentIds}
            setSelectedStudentIds={setSelectedStudentIds}
            refetchStudents={refetchStudents}
            getGradeLabel={getGradeLabel}
          />
        )}

        {activeTab === "rollcall" && (
          <ClassRollCallTab
            classId={classId}
            students={students}
            currentUserId={currentUserId}
            getInitials={getInitials}
          />
        )}

        {activeTab === "attendance" && (
          <ClassAttendanceStats classId={classId} />
        )}
      </div>

      <ConfirmDialog
        open={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Xóa lớp học?"
        message={`Bạn có chắc chắn muốn xóa lớp học "${activeClass.name}"? Mọi phân công giáo viên sẽ bị hủy bỏ. Học sinh trong lớp sẽ không còn thuộc lớp này.`}
        confirmText="Xóa lớp học"
        cancelText="Hủy"
        variant="danger"
        isConfirming={isDeleting}
      />
    </div>
  );
};
