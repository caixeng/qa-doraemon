import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Printer,
  Copy,
  Flame,
  Coffee,
  UtensilsCrossed,
  Apple,
  Eye,
} from "lucide-react";
import { cn } from "../lib/utils";
import { api } from "../lib/api";
import { toast } from "../stores/toastStore";
import { useSlidePanel, ErrorState, ConfirmDialog, PageHeader, Button } from "../components/ui";
import { MealPlanForm } from "../components/forms/MealPlanForm";
import { MealPlanDetailPanel } from "../components/details/MealPlanDetailPanel";
import { useAuthStore } from "../stores/authStore";
import { useClassesList } from "../hooks/useClassesList";

export function Nutrition({ classId }: { classId?: string }) {
  const [searchParams] = useSearchParams();
  const urlClassId = searchParams.get('classId') || undefined;
  const user = useAuthStore((state) => state.user);
  const isPrivileged = user?.role === 'admin' || user?.role === 'teacher';
  const { openPanel } = useSlidePanel();

  // States
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedClassId, setSelectedClassId] = useState<string>(classId || urlClassId || "all");
  const [cloning, setCloning] = useState(false);
  const [showCloneConfirm, setShowCloneConfirm] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(() => {
    const day = new Date().getDay();
    return day === 0 ? 0 : Math.min(day - 1, 5);
  });

  useEffect(() => {
    if (classId) {
      setSelectedClassId(classId);
    } else if (urlClassId) {
      setSelectedClassId(urlClassId);
    }
  }, [classId, urlClassId]);

  // 1. Fetch classes for creation form & filter
  const { classesList } = useClassesList();

  // 1b. Fetch school metadata for official print header & footer
  const { data: schoolInfo } = useQuery({
    queryKey: ['school-public-info'],
    queryFn: async () => {
      const res = await api.getAll<any>('schools', { page: 1, pageSize: 1 });
      return res.data?.data?.[0] || null;
    },
    staleTime: 5 * 60 * 1000,
  });

  // Helper: Get Monday of the week for currentDate
  const getMonday = (d: Date) => {
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    return new Date(d.setDate(diff));
  };

  const monday = getMonday(new Date(currentDate));
  const weekDates = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });

  const startOfWeekStr = weekDates[0].toISOString().split('T')[0];
  const endOfWeekStr = weekDates[5].toISOString().split('T')[0];

  // 2. Fetch meal plans for the selected week
  const { data: mealPlansResponse, isLoading, isError, refetch } = useQuery({
    queryKey: ['meal-plans-weekly', startOfWeekStr, endOfWeekStr, selectedClassId],
    queryFn: () => {
      const filters: Record<string, any> = {};
      if (selectedClassId !== "all") {
        filters.class_id = selectedClassId;
      }
      return api.getAll<any>(
        'meal_plans',
        { page: 1, pageSize: 500, sortBy: 'date', sortOrder: 'asc' },
        {
          dateRange: {
            column: 'date',
            from: startOfWeekStr,
            to: endOfWeekStr
          },
          filters: Object.keys(filters).length > 0 ? filters : undefined
        }
      );
    }
  });
  const mealPlans = mealPlansResponse?.data?.data || [];

  // Organize meal plans in a day-meal grid
  const getMealPlanForCell = (dateStr: string, mealType: string) => {
    return mealPlans.find(mp => {
      if (mp.date !== dateStr) return false;
      
      // Ánh xạ tương thích ngược cho dữ liệu cũ
      if (mealType === 'breakfast_7h30' && mp.meal_type === 'breakfast') return true;
      if (mealType === 'lunch_10h25' && mp.meal_type === 'lunch') return true;
      if (mealType === 'snack_15h25' && mp.meal_type === 'afternoon_snack') return true;
      
      return mp.meal_type === mealType;
    });
  };

  const MEAL_ROWS = [
    {
      mealGroup: 'breakfast',
      mealGroupLabel: 'Bữa Sáng',
      mealType: 'breakfast_7h30',
      timeLabel: '7h30',
      isGroupStart: true,
      groupSpan: 2
    },
    {
      mealGroup: 'breakfast',
      mealGroupLabel: 'Bữa Sáng',
      mealType: 'breakfast_9h40',
      timeLabel: '9h40',
      isGroupStart: false
    },
    {
      mealGroup: 'lunch',
      mealGroupLabel: 'Bữa Trưa',
      mealType: 'lunch_10h25',
      timeLabel: '10h25',
      isGroupStart: true,
      groupSpan: 2
    },
    {
      mealGroup: 'lunch',
      mealGroupLabel: 'Bữa Trưa',
      mealType: 'lunch_chao',
      timeLabel: 'Dành cho trẻ chưa ăn được cơm',
      isGroupStart: false
    },
    {
      mealGroup: 'afternoon',
      mealGroupLabel: 'Bữa Chiều',
      timeLabel: '14h15',
      mealType: 'snack_14h15',
      isGroupStart: true,
      groupSpan: 2
    },
    {
      mealGroup: 'afternoon',
      mealGroupLabel: 'Bữa Chiều',
      timeLabel: '15h25',
      mealType: 'snack_15h25',
      isGroupStart: false
    }
  ];

  // Navigating weeks
  const handlePrevWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 7);
    setCurrentDate(d);
  };

  const handleNextWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 7);
    setCurrentDate(d);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // SlidePanel handlers
  const handleOpenDetail = (planId: string) => {
    openPanel({
      title: 'Chi tiết thực đơn',
      icon: <UtensilsCrossed size={14} />,
      width: 768,
      component: (
        <MealPlanDetailPanel 
          mealPlanId={planId} 
          classesList={classesList}
          onDeleteSuccess={() => refetch()}
          readOnly={!isPrivileged}
        />
      )
    });
  };

  const handleCreateMealPlan = () => {
    openPanel({
      title: 'Thêm thực đơn dinh dưỡng mới',
      icon: <Plus size={14} />,
      width: 768,
      component: (
        <MealPlanForm 
          mealPlan={selectedClassId !== 'all' ? { class_id: selectedClassId, date: startOfWeekStr, meal_type: 'breakfast_7h30' } : undefined}
          classesList={classesList}
          onSuccess={() => refetch()}
        />
      )
    });
  };

  const handleQuickAddClick = (dateStr: string, mealType: string) => {
    const initialPlan = {
      date: dateStr,
      meal_type: mealType,
      class_id: selectedClassId === "all" ? "" : selectedClassId
    };
    openPanel({
      title: 'Thêm thực đơn dinh dưỡng nhanh',
      icon: <Plus size={14} />,
      width: 768,
      component: (
        <MealPlanForm 
          mealPlan={initialPlan}
          classesList={classesList}
          onSuccess={() => refetch()}
        />
      )
    });
  };

  // Clone from last week logic
  const handleCloneLastWeek = async (skipConfirm = false) => {
    setCloning(true);
    try {
      const lastMonday = new Date(monday);
      lastMonday.setDate(monday.getDate() - 7);
      const lastSaturday = new Date(monday);
      lastSaturday.setDate(monday.getDate() - 2); // Thứ Bảy tuần trước

      const lastStartStr = lastMonday.toISOString().split('T')[0];
      const lastEndStr = lastSaturday.toISOString().split('T')[0];

      const filters: Record<string, any> = {};
      if (selectedClassId !== "all") {
        filters.class_id = selectedClassId;
      }
      const lastWeekRes = await api.getAll<any>(
        'meal_plans',
        { page: 1, pageSize: 500 },
        {
          dateRange: {
            column: 'date',
            from: lastStartStr,
            to: lastEndStr
          },
          filters: Object.keys(filters).length > 0 ? filters : undefined
        }
      );

      const lastWeekPlans = lastWeekRes.data?.data || [];
      if (lastWeekPlans.length === 0) {
        toast.warning('Không có dữ liệu', 'Không tìm thấy thực đơn nào ở tuần trước để sao chép.');
        return;
      }

      // Check if we already have plans this week
      if (mealPlans.length > 0 && !skipConfirm) {
        setShowCloneConfirm(true);
        return;
      }

      // Delete current week's plans first
      if (mealPlans.length > 0) {
        for (const mp of mealPlans) {
          await api.remove('meal_plans', mp.id);
        }
      }

      // Prepare cloned plans
      const schoolId = user?.school_id || '00000000-0000-0000-0000-000000000001';
      const clonedPayloads = lastWeekPlans
        .filter(mp => {
          const d = new Date(mp.date);
          return d.getDay() !== 0; // Bỏ qua Chủ Nhật
        })
        .map(mp => {
          const mpDate = new Date(mp.date);
          const dayOffset = mpDate.getDay() === 0 ? 5 : mpDate.getDay() - 1;
          
          const newDate = new Date(monday);
          newDate.setDate(monday.getDate() + dayOffset);
          
          return {
            school_id: schoolId,
            class_id: mp.class_id,
            date: newDate.toISOString().split('T')[0],
            meal_type: mp.meal_type,
            menu_items: mp.menu_items,
            calories: mp.calories,
            notes: mp.notes,
            created_by: user?.id || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
        });

      // Bulk insert
      const res = await api.createMany('meal_plans', clonedPayloads);
      if (res.error) throw new Error(res.error);

      toast.success(`Sao chép thành công ${clonedPayloads.length} thực đơn từ tuần trước!`);
      refetch();
    } catch (err: any) {
      toast.error('Lỗi khi sao chép thực đơn', err.message || 'Lỗi hệ thống');
    } finally {
      setCloning(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const getMealTypeLabel = (type: string) => {
    switch (type) {
      case 'breakfast': return 'Bữa Sáng';
      case 'lunch': return 'Bữa Trưa';
      case 'afternoon_snack': return 'Bữa Phụ';
      default: return type;
    }
  };

  const getMealTypeIcon = (type: string) => {
    switch (type) {
      case 'breakfast':
        return <Coffee className="w-4 h-4 text-amber-500" />;
      case 'lunch':
        return <UtensilsCrossed className="w-4 h-4 text-primary" />;
      case 'afternoon_snack':
        return <Apple className="w-4 h-4 text-success" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 print:space-y-4 print:p-0">
      {/* Header section - hidden in printing */}
      <div className="print:hidden">
        {!classId ? (
          <PageHeader
            title="Dinh dưỡng & Thực đơn"
            subtitle="Lập kế hoạch thực đơn dinh dưỡng hàng tuần (Thứ 2 – Thứ 7) và in gửi phụ huynh học sinh."
            icon={<UtensilsCrossed className="w-5 h-5" />}
            actions={
              <>
                {isPrivileged && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCloneLastWeek(false)}
                    disabled={cloning}
                    loading={cloning}
                    leftIcon={<Copy className="w-4 h-4" />}
                  >
                    <span className="hidden md:inline">Nhân bản tuần trước</span>
                    <span className="md:hidden">Sao chép</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePrint}
                  leftIcon={<Printer className="w-4 h-4" />}
                >
                  <span className="hidden sm:inline">In thực đơn</span>
                  <span className="sm:hidden">In</span>
                </Button>
                {isPrivileged && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleCreateMealPlan}
                    leftIcon={<Plus className="w-4 h-4" />}
                  >
                    <span className="hidden sm:inline">Thêm thực đơn</span>
                    <span className="sm:hidden">Thêm</span>
                  </Button>
                )}
              </>
            }
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-on-surface-variant uppercase tracking-wider font-inter">
              Thực đơn dinh dưỡng lớp
            </h3>
            <div className="flex flex-wrap gap-2 shrink-0">
              {isPrivileged && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleCloneLastWeek(false)}
                  disabled={cloning}
                  loading={cloning}
                  leftIcon={<Copy className="w-4 h-4" />}
                >
                  Nhân bản tuần trước
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrint}
                leftIcon={<Printer className="w-4 h-4" />}
              >
                In thực đơn
              </Button>
              {isPrivileged && (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCreateMealPlan}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  Thêm thực đơn
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Week navigator & Filters - hidden in printing */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4 bg-surface border border-outline-variant/40 rounded-2xl p-2.5 md:p-4 print:hidden shadow-xs">
        <div className="flex items-center gap-1.5 md:gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={handlePrevWeek}
            aria-label="Tuần trước"
            className="shrink-0 min-h-10 min-w-10 flex items-center justify-center hover:bg-surface-container-high/60 rounded-xl text-on-surface transition-colors cursor-pointer border border-outline-variant/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleToday}
            className="shrink-0 px-3 min-h-10 bg-surface-container hover:bg-surface-container-high text-xs font-bold text-on-surface rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            Tuần Này
          </button>

          <span className="shrink-0 text-[12px] md:text-sm font-bold font-inter tabular-nums text-on-surface px-2 whitespace-nowrap">
            {weekDates[0].toLocaleDateString('vi-VN')} - {weekDates[5].toLocaleDateString('vi-VN')}
          </span>

          <button
            type="button"
            onClick={handleNextWeek}
            aria-label="Tuần sau"
            className="shrink-0 min-h-10 min-w-10 flex items-center justify-center hover:bg-surface-container-high/60 rounded-xl text-on-surface transition-colors cursor-pointer border border-outline-variant/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {!classId && (
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full md:w-auto bg-surface-container-low text-on-surface py-2 px-3 rounded-xl border border-outline-variant/40 focus:border-primary focus:outline-none transition-all text-sm font-semibold cursor-pointer"
          >
            <option value="all">Thực đơn chung toàn trường</option>
            {classesList.map((c) => (
              <option key={c.id} value={c.id}>
                Thực đơn riêng lớp {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Print-only Header */}
      <div className="hidden print:block text-center py-4 border-b-2 border-slate-900">
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
          {schoolInfo?.name || 'TRƯỜNG MẦM NON DORAEMON'}
        </p>
        {schoolInfo?.address && (
          <p className="text-[11px] text-slate-600 mt-0.5">{schoolInfo.address}</p>
        )}
        <h1 className="text-xl font-bold uppercase tracking-wide text-slate-900 mt-2">
          THỰC ĐƠN DINH DƯỠNG TUẦN
        </h1>
        <p className="text-sm font-semibold text-slate-700 mt-1 tabular-nums">
          Từ ngày: {weekDates[0].toLocaleDateString('vi-VN')} đến ngày {weekDates[5].toLocaleDateString('vi-VN')}
        </p>
        <p className="text-xs text-slate-600 mt-0.5">
          {selectedClassId === "all" ? "Áp dụng: Toàn trường" : `Áp dụng riêng cho lớp: ${classesList.find(c => c.id === selectedClassId)?.name}`}
        </p>
      </div>

      {/* Weekly Grid */}
      {isLoading ? (
        <div className="h-96 bg-surface border border-outline-variant/20 rounded-3xl animate-pulse shadow-xs" />
      ) : isError ? (
        <ErrorState onRetry={refetch} />
      ) : (
        <>
          {/* Mobile Day-by-Day View (md:hidden print:hidden) */}
          <div className="md:hidden space-y-3.5 print:hidden">
            {/* Day selector pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {weekDates.map((d, idx) => {
                const dayName = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][idx];
                const isSelected = selectedDayIndex === idx;
                const isToday = new Date().toDateString() === d.toDateString();
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedDayIndex(idx)}
                    className={cn(
                      "flex-1 min-w-[52px] py-2 px-1 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer border text-center",
                      isSelected
                        ? "bg-primary text-white border-primary shadow-xs font-bold"
                        : isToday
                        ? "bg-primary/10 text-primary border-primary/30 font-semibold"
                        : "bg-surface-container-low text-on-surface-variant border-outline-variant/30 hover:bg-surface-container font-medium"
                    )}
                  >
                    <span className="text-[10.5px] uppercase tracking-wider">{dayName}</span>
                    <span className="text-[12.5px] font-bold mt-0.5">{d.getDate()}/{d.getMonth() + 1}</span>
                  </button>
                );
              })}
            </div>

            {/* Meals for selected day */}
            {(() => {
              const selectedDate = weekDates[selectedDayIndex] || weekDates[0];
              const dateStr = selectedDate.toISOString().split('T')[0];

              return (
                <div className="space-y-3">
                  {MEAL_ROWS.map((row) => {
                    const plan = getMealPlanForCell(dateStr, row.mealType);
                    const isChao = row.mealType === 'lunch_chao';

                    return (
                      <div
                        key={row.mealType}
                        onClick={() => {
                          if (plan) {
                            handleOpenDetail(plan.id);
                          } else if (isPrivileged) {
                            handleQuickAddClick(dateStr, row.mealType);
                          }
                        }}
                        className={cn(
                          "bg-surface rounded-2xl border p-3.5 shadow-2xs transition-colors",
                          plan
                            ? "border-outline-variant/40 hover:border-primary/40 cursor-pointer active:scale-99"
                            : isPrivileged
                            ? "border-dashed border-outline-variant/60 hover:border-primary/60 cursor-pointer"
                            : "border-outline-variant/20 opacity-70"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-outline-variant/20">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-xl bg-primary/10 text-primary">
                              {getMealTypeIcon(row.mealGroup)}
                            </span>
                            <div>
                              <h4 className="text-xs font-bold text-on-surface">
                                {row.mealGroupLabel}
                              </h4>
                              <span className="text-[11px] font-semibold text-on-surface-variant">
                                {row.timeLabel}
                              </span>
                            </div>
                          </div>

                          {plan?.calories && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-full">
                              <Flame className="w-3 h-3" />
                              {plan.calories} kcal
                            </span>
                          )}
                        </div>

                        {plan ? (
                          <div className="space-y-1.5">
                            <p className="text-[13px] font-semibold text-on-surface whitespace-pre-line leading-relaxed">
                              {plan.menu_items}
                            </p>
                            {plan.notes && (
                              <p className="text-[11.5px] text-on-surface-variant italic">
                                Lưu ý: {plan.notes}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="py-2 text-center">
                            {isPrivileged ? (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Thêm thực đơn cho giờ này
                              </span>
                            ) : (
                              <span className="text-xs text-on-surface-variant/50 italic">
                                Chưa có thực đơn
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* Desktop Table View (hidden md:block, always visible when printing) */}
          <div className="hidden md:block print:block overflow-x-auto max-h-[650px] overflow-y-auto print:max-h-none print:overflow-visible relative bg-surface border border-outline-variant/40 rounded-[32px] print:border-slate-300 print:rounded-none shadow-xs print:shadow-none">
            <table className="w-full text-left text-sm border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-[#33a2f2] dark:bg-slate-800 border-b border-sky-400 dark:border-slate-700 print:bg-[#33a2f2]">
                  <th className="px-3 py-3 font-extrabold text-slate-900 dark:text-slate-200 text-[12px] uppercase tracking-wider text-center w-[6%] sticky top-0 z-10 bg-[#33a2f2] dark:bg-slate-800 shadow-[0_1px_0_0_#38bdf8] dark:shadow-[0_1px_0_0_theme(colors.slate.700)] select-none">Bữa ăn</th>
                  <th className="px-3 py-3 font-extrabold text-slate-900 dark:text-slate-200 text-[12px] uppercase tracking-wider text-center w-[10%] sticky top-0 z-10 bg-[#33a2f2] dark:bg-slate-800 shadow-[0_1px_0_0_#38bdf8] dark:shadow-[0_1px_0_0_theme(colors.slate.700)] border-l border-sky-300 dark:border-slate-700 select-none">Thời gian</th>
                  {weekDates.map((d, index) => {
                    const dayName = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][index];
                    const isToday = new Date().toDateString() === d.toDateString();
                    return (
                      <th
                        key={index}
                        className={cn(
                          "px-4 py-3 font-extrabold text-[12px] uppercase tracking-wider text-center border-l border-sky-300 dark:border-slate-700 sticky top-0 z-10 shadow-[0_1px_0_0_#38bdf8] dark:shadow-[0_1px_0_0_theme(colors.slate.700)] select-none",
                          isToday 
                            ? "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 print:bg-amber-100" 
                            : "bg-[#33a2f2] text-slate-900 dark:bg-slate-800 dark:text-slate-200"
                        )}
                      >
                        <div className="font-bold">{dayName}</div>
                        <div className="text-[12px] opacity-80 mt-0.5 font-medium">{d.toLocaleDateString('vi-VN')}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 dark:divide-slate-800/80 print:divide-slate-200">
                {MEAL_ROWS.map((row, rowIndex) => (
                  <tr 
                    key={row.mealType} 
                    className={cn(
                      "hover:bg-sky-50/10 transition-colors",
                      row.mealType === 'lunch_chao' && "bg-amber-50/10 print:bg-amber-50/10"
                    )}
                  >
                    {/* Bữa ăn (Group) - Sử dụng RowSpan */}
                    {row.isGroupStart && (
                      <td 
                        rowSpan={row.groupSpan} 
                        className="bg-[#99d5ff] dark:bg-slate-800/30 print:bg-[#99d5ff] text-center border-r border-sky-200 dark:border-slate-700/50 print:border-slate-300 select-none align-middle w-[6%] [print-color-adjust:exact]"
                        style={{ verticalAlign: 'middle' }}
                      >
                        <div 
                          className="font-extrabold text-sky-950 dark:text-sky-300 text-xs tracking-widest text-center mx-auto uppercase py-4"
                          style={{ 
                            writingMode: 'vertical-lr', 
                            transform: 'rotate(180deg)', 
                            whiteSpace: 'nowrap',
                            display: 'inline-block'
                          }}
                        >
                          {row.mealGroupLabel}
                        </div>
                      </td>
                    )}

                    {/* Thời gian */}
                    <td 
                      className={cn(
                        "px-2 py-4 font-bold text-center border-r border-sky-100 dark:border-slate-800/30 print:border-slate-200 text-xs w-[10%] select-none bg-slate-50/50 dark:bg-slate-900/30 print:bg-slate-50",
                        row.mealType === 'lunch_chao' && "bg-amber-50/40 dark:bg-amber-950/20 print:bg-amber-50/40"
                      )}
                      style={{ verticalAlign: 'middle' }}
                    >
                      {row.timeLabel === 'Dành cho trẻ chưa ăn được cơm' ? (
                        <div 
                          className="text-[12px] text-red-600 dark:text-red-400 font-extrabold text-center mx-auto leading-none py-2"
                          style={{ 
                            writingMode: 'vertical-lr', 
                            transform: 'rotate(180deg)', 
                            whiteSpace: 'nowrap',
                            display: 'inline-block'
                          }}
                        >
                          Dành cho trẻ chưa ăn được cơm
                        </div>
                      ) : (
                        <span className="font-mono text-xs text-slate-700 dark:text-slate-300">{row.timeLabel}</span>
                      )}
                    </td>

                    {/* Các ngày trong tuần */}
                    {weekDates.map((d, dayIndex) => {
                      const dateStr = d.toISOString().split('T')[0];
                      const plan = getMealPlanForCell(dateStr, row.mealType);
                      
                      return (
                        <td 
                          key={dayIndex} 
                          onClick={() => plan && handleOpenDetail(plan.id)}
                          className={cn(
                            "px-4 py-4 text-center border-l border-sky-100 dark:border-slate-800/40 print:border-slate-200 align-top relative group min-w-[130px] transition-all",
                            plan ? "cursor-pointer hover:bg-sky-50/30 dark:hover:bg-slate-800/20" : "hover:bg-slate-50/30 dark:hover:bg-slate-800/20",
                            row.mealType === 'lunch_chao' && "border-t border-dashed border-sky-300! dark:border-slate-700/60 bg-amber-50/10 dark:bg-amber-950/5 print:bg-amber-50/5"
                          )}
                        >
                          {plan ? (
                            <div className="flex flex-col justify-between h-full min-h-[90px] text-left">
                              <div className="space-y-2">
                                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                                  {plan.menu_items}
                                </p>
                                {plan.calories && (
                                  <div className="inline-flex items-center gap-0.5 text-[12px] font-bold text-amber-700 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/40 px-1.5 py-0.5 rounded-md border border-amber-100 dark:border-amber-900/30 print:bg-white">
                                    <Flame className="w-2.5 h-2.5 shrink-0" />
                                    {plan.calories} kcal
                                  </div>
                                )}
                                {plan.notes && (
                                  <p className="text-[12px] text-slate-500 dark:text-slate-400 italic leading-tight select-text" onClick={(e) => e.stopPropagation()}>
                                    Lưu ý: {plan.notes}
                                  </p>
                                )}
                              </div>

                              {/* View detail button on hover (prints-hidden) */}
                              <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-opacity mt-2 print:hidden">
                                <span className="p-1 text-primary bg-primary/5 dark:bg-primary/10 rounded-lg border border-primary/20 dark:border-primary/30 flex items-center justify-center">
                                  <Eye className="w-3.5 h-3.5" />
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center min-h-[90px] h-full" onClick={(e) => e.stopPropagation()}>
                              {isPrivileged ? (
                                <button
                                  type="button"
                                  onClick={() => handleQuickAddClick(dateStr, row.mealType)}
                                  aria-label={`Thêm thực đơn ${row.mealGroupLabel} (${row.timeLabel}) ngày ${d.toLocaleDateString('vi-VN')}`}
                                  className="w-9 h-9 rounded-full border border-dashed border-sky-200 dark:border-slate-700 hover:border-primary dark:hover:border-primary text-sky-400 dark:text-slate-500 hover:text-primary dark:hover:text-primary hover:bg-primary/5 dark:hover:bg-primary/10 flex items-center justify-center transition-colors cursor-pointer print:hidden"
                                  title="Thêm thực đơn nhanh"
                                >
                                  <Plus className="w-4 h-4" aria-hidden="true" />
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400/60 dark:text-slate-500/50 italic select-none">Chưa có thực đơn</span>
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Footer notes on printed menu */}
      <div className="hidden print:flex justify-between items-center text-[12px] text-slate-600 mt-8 border-t border-slate-300 pt-4 font-inter">
        <div className="text-left font-bold text-slate-800">
          {(schoolInfo?.name || 'TRƯỜNG MẦM NON DORAEMON').toUpperCase()}
          {schoolInfo?.phone ? ` • ĐT: ${schoolInfo.phone}` : ''}
        </div>
        <div>
          Phụ huynh vui lòng theo dõi chế độ dinh dưỡng hàng ngày của trẻ trên ứng dụng.
        </div>
      </div>

      <ConfirmDialog
        open={showCloneConfirm}
        title="Sao chép đè thực đơn?"
        message="Tuần này đã có thực đơn. Bạn có chắc chắn muốn sao chép đè từ tuần trước?"
        confirmText="Sao chép đè"
        cancelText="Hủy"
        variant="warning"
        onConfirm={async () => {
          setShowCloneConfirm(false);
          await handleCloneLastWeek(true);
        }}
        onClose={() => setShowCloneConfirm(false)}
      />
    </div>
  );
}
