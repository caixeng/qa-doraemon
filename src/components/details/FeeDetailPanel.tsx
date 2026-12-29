import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DollarSign,
  Printer,
  Check,
  MessageCircle,
  Edit2,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { fetchReceipt, type ReceiptData } from '../../lib/receipt';
import { useSlidePanel } from '../../context/SlidePanelContext';
import { FeeForm } from '../forms/FeeForm';
import { Button, ConfirmDialog, PrintPortal } from '../ui';
import { toast } from '../../stores/toastStore';
import { cn } from '../../lib/utils';
import { zalo, zaloEnabled } from '../../lib/zalo';
import type { TuitionFeeRow, StudentRow, GuardianRow } from '../../types/database';

interface FeeWithJoins extends TuitionFeeRow {
  students?: StudentRow & { classes?: { name: string } | null; guardians?: GuardianRow[] };
  users?: { full_name: string };
}

interface SchoolPublicInfo {
  id?: string;
  name?: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  principal_name?: string | null;
}

interface FeeDetailPanelProps {
  feeId: string;
  onDeleteSuccess?: () => void;
}

export const FeeDetailPanel: React.FC<FeeDetailPanelProps> = ({
  feeId,
  onDeleteSuccess,
}) => {
  const queryClient = useQueryClient();
  const { openPanel, closePanel } = useSlidePanel();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isMarkPaidDialogOpen, setIsMarkPaidDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSendingZalo, setIsSendingZalo] = useState(false);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);

  // 1. Fetch Tuition Fee detail
  const { data: feeResponse, isLoading: isLoadingFee } = useQuery({
    queryKey: ['fee-detail', feeId],
    queryFn: () =>
      api.getById(
        'tuition_fees',
        feeId,
        '*, students(id, full_name, student_code, classes(name), guardians(*)), users(full_name)'
      ),
  });
  const fee = feeResponse?.data as FeeWithJoins | undefined;

  // 2. Fetch canonical receipt via RPC (graceful fallback if unavailable)
  const { data: receipt } = useQuery<ReceiptData | null>({
    queryKey: ['fee-receipt', feeId],
    queryFn: async () => {
      try {
        return await fetchReceipt(feeId);
      } catch {
        return null;
      }
    },
    enabled: !!feeId,
    retry: false,
  });

  // 3. Fallback school metadata from `schools` table
  const { data: schoolFallback } = useQuery<SchoolPublicInfo | null>({
    queryKey: ['school-public-info'],
    queryFn: async () => {
      const res = await api.getAll<SchoolPublicInfo>('schools', { page: 1, pageSize: 1 });
      return res.data?.data?.[0] || null;
    },
    staleTime: 5 * 60 * 1000,
  });

  const invalidateFinanceQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['fee-detail', feeId] });
    queryClient.invalidateQueries({ queryKey: ['fee-receipt', feeId] });
    queryClient.invalidateQueries({ queryKey: ['tuition-fees-list'] });
    queryClient.invalidateQueries({ queryKey: ['month-aggregates-finance'] });
    queryClient.invalidateQueries({ queryKey: ['finance-chart-data'] });
  };

  const handleEdit = () => {
    if (!fee) return;
    openPanel({
      title: 'Chỉnh sửa phiếu thu',
      icon: <Edit2 size={14} />,
      width: 768,
      component: (
        <FeeForm
          fee={fee}
          onSuccess={() => {
            invalidateFinanceQueries();
          }}
        />
      ),
    });
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await api.remove('tuition_fees', feeId);
      if (res.error) throw new Error(res.error);
      toast.success('Xóa phiếu thu học phí thành công!');
      invalidateFinanceQueries();
      setIsDeleteDialogOpen(false);
      closePanel();
      if (onDeleteSuccess) onDeleteSuccess();
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi khi xóa phiếu thu', err?.message || 'Lỗi hệ thống');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!fee) return;
    setIsMarkingPaid(true);
    try {
      const res = await api.update('tuition_fees', feeId, {
        paid_amount: fee.total_amount,
        status: 'paid',
        paid_date: new Date().toISOString().split('T')[0],
        updated_at: new Date().toISOString(),
      });
      if (res.error) throw new Error(res.error);
      toast.success('Đã xác nhận thu đủ học phí!');
      setIsMarkPaidDialogOpen(false);
      invalidateFinanceQueries();
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi khi cập nhật thanh toán', err?.message || 'Lỗi hệ thống');
    } finally {
      setIsMarkingPaid(false);
    }
  };

  const handleZaloReminder = async () => {
    if (!fee) return;
    const primaryGuardian =
      fee.students?.guardians?.find((g: GuardianRow) => g.is_primary) ||
      fee.students?.guardians?.[0];
    const phone = primaryGuardian?.phone;
    const studentName = fee.students?.full_name || 'Học sinh';

    if (!phone) {
      toast.error('Không thể nhắc nợ', `Học sinh ${studentName} chưa cập nhật số điện thoại phụ huynh.`);
      return;
    }

    setIsSendingZalo(true);
    try {
      const remaining = Number(fee.total_amount) - Number(fee.paid_amount);
      const res = await zalo.sendFeeReminder(phone, studentName, remaining, fee.month);
      if (res.success) {
        toast.success(`Đã gửi tin nhắn nhắc nợ qua Zalo OA đến phụ huynh của em ${studentName} (${phone})`);
      } else {
        throw new Error(res.error || 'Lỗi gửi tin nhắn');
      }
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi khi gửi Zalo OA', err?.message || 'Lỗi kết nối');
    } finally {
      setIsSendingZalo(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const formatMoney = (value?: number | null) => `${Number(value || 0).toLocaleString('vi-VN')} ₫`;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-xs font-bold uppercase tracking-wider">
            Đã đóng
          </span>
        );
      case 'partial':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25 text-xs font-bold uppercase tracking-wider">
            Đóng một phần
          </span>
        );
      case 'overdue':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 text-xs font-bold uppercase tracking-wider">
            Quá hạn
          </span>
        );
      case 'pending':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 text-xs font-bold uppercase tracking-wider">
            Chờ thanh toán
          </span>
        );
    }
  };

  if (isLoadingFee) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-20 animate-pulse space-y-4">
        <div className="w-16 h-16 bg-surface-container rounded-full" />
        <div className="h-4 bg-surface-container rounded w-1/3" />
        <div className="h-3 bg-surface-container rounded w-1/4" />
      </div>
    );
  }

  if (!fee) {
    return (
      <div className="p-8 text-center text-on-surface-variant italic">
        Không tìm thấy thông tin phiếu thu học phí.
      </div>
    );
  }

  const primaryGuardian =
    fee.students?.guardians?.find((g: GuardianRow) => g.is_primary) ||
    fee.students?.guardians?.[0];
  const hasPhone = !!primaryGuardian?.phone;

  const schoolName =
    receipt?.school?.name || schoolFallback?.name || 'Trường Mầm Non Doraemon';
  const schoolAddress = receipt?.school?.address || schoolFallback?.address || '';
  const schoolPhone = receipt?.school?.phone || schoolFallback?.phone || '';
  const schoolEmail = receipt?.school?.email || schoolFallback?.email || '';
  const receiptNumber =
    receipt?.receipt_number || `FP-${fee.id?.substring(0, 8).toUpperCase()}`;

  const studentName = receipt?.student?.full_name || fee.students?.full_name || '—';
  const studentCode = receipt?.student?.student_code || fee.students?.student_code || '—';
  const className =
    receipt?.student?.class_name || fee.students?.classes?.name || 'Chưa xếp lớp';
  const guardianName = receipt?.guardian?.full_name || primaryGuardian?.full_name || '';
  const guardianPhone = receipt?.guardian?.phone || primaryGuardian?.phone || '';
  const accountantName =
    receipt?.created_by?.full_name || fee.users?.full_name || 'Kế toán trường';

  const baseAmount = receipt?.base_amount ?? fee.base_amount ?? 0;
  const mealAmount = receipt?.meal_amount ?? fee.meal_amount ?? 0;
  const extraAmount = receipt?.extra_amount ?? fee.extra_amount ?? 0;
  const discountAmount = receipt?.discount ?? fee.discount ?? 0;
  const totalAmount = receipt?.total_amount ?? fee.total_amount ?? 0;
  const paidAmount = receipt?.paid_amount ?? fee.paid_amount ?? 0;
  const remainingAmount =
    receipt?.remaining ?? Math.max(0, Number(totalAmount) - Number(paidAmount));

  return (
    <div className="flex flex-col h-full bg-surface-container-low select-none">
      {/* ═══ DETAIL HEADER ═══ */}
      <div className="px-6 py-5 bg-surface border-b border-outline-variant/30 flex items-center justify-between gap-3 flex-wrap shrink-0 shadow-xs">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 bg-primary/10 rounded-2xl overflow-hidden border border-primary/20 shrink-0 flex items-center justify-center text-primary">
            <DollarSign className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[18px] font-bold text-on-surface leading-tight font-inter">
                Phiếu thu học phí tháng {fee.month}/{fee.year}
              </h2>
              {getStatusBadge(fee.status)}
            </div>
            <p className="text-[12px] text-on-surface-variant font-medium mt-1 truncate">
              Học sinh: {studentName} ({studentCode}) • Lớp: {className}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            onClick={handlePrint}
            variant="outline"
            size="sm"
            className="rounded-xl flex items-center gap-1 cursor-pointer text-xs"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" /> In biên lai
          </Button>
          <Button
            type="button"
            onClick={handleEdit}
            variant="outline"
            size="sm"
            className="rounded-xl flex items-center gap-1 cursor-pointer text-xs"
          >
            <Edit2 className="w-3.5 h-3.5" aria-hidden="true" /> Sửa
          </Button>
          <Button
            type="button"
            onClick={() => setIsDeleteDialogOpen(true)}
            variant="outline"
            size="sm"
            className="rounded-xl border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:border-rose-300 text-rose-600 dark:text-rose-400 flex items-center gap-1 cursor-pointer text-xs"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Xóa
          </Button>
        </div>
      </div>

      {/* Quick Reminder & Confirm Actions */}
      {fee.status !== 'paid' && (
        <div className="px-6 py-4 bg-surface-container-low border-b border-outline-variant/20 flex flex-wrap gap-3 shrink-0">
          <Button
            type="button"
            onClick={() => setIsMarkPaidDialogOpen(true)}
            loading={isMarkingPaid}
            disabled={isMarkingPaid}
            className="flex-1 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer py-2.5"
          >
            <Check className="w-4 h-4" aria-hidden="true" /> Xác nhận đã thu đủ học phí
          </Button>
          {zaloEnabled && (
            <Button
              type="button"
              onClick={handleZaloReminder}
              loading={isSendingZalo}
              disabled={isSendingZalo || !hasPhone}
              variant="outline"
              className={cn(
                'flex-1 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 py-2.5',
                hasPhone
                  ? 'text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800 hover:bg-sky-500/10'
                  : 'text-on-surface-variant/50 border-outline-variant/30 cursor-not-allowed opacity-60 bg-surface-container-low'
              )}
              title={
                hasPhone
                  ? 'Gửi nhắc nhở học phí qua Zalo OA của trường'
                  : 'Chưa đăng ký số điện thoại phụ huynh'
              }
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" /> Nhắc nợ qua Zalo
            </Button>
          )}
        </div>
      )}

      {/* ═══ SCREEN RECEIPT PREVIEW ═══ */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div className="bg-surface p-6 rounded-2xl border border-outline-variant/40 shadow-xs space-y-6">
          <div className="flex justify-between items-start gap-4 pb-4 border-b border-outline-variant/25">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-primary">
                {schoolName}
              </h3>
              {schoolAddress && (
                <p className="text-[12px] text-on-surface-variant font-medium mt-1">
                  {schoolAddress}
                </p>
              )}
              {(schoolPhone || schoolEmail) && (
                <p className="text-[12px] text-on-surface-variant font-medium">
                  {[schoolPhone ? `ĐT: ${schoolPhone}` : '', schoolEmail ? `Email: ${schoolEmail}` : '']
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              <span className="text-[12px] font-bold text-on-surface-variant uppercase tracking-wider block">
                BIÊN LAI HỌC PHÍ
              </span>
              <span className="text-xs font-mono font-bold tabular-nums text-primary mt-1 block">
                #{receiptNumber}
              </span>
            </div>
          </div>

          {/* Student Profile Info */}
          <div>
            <h4 className="text-[12px] font-extrabold text-on-surface-variant uppercase tracking-wider mb-3">
              1. Thông tin học sinh
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-[13.5px]">
              <div>
                <span className="text-on-surface-variant text-xs block">Họ và tên trẻ:</span>
                <span className="font-bold text-on-surface">{studentName}</span>
              </div>
              <div>
                <span className="text-on-surface-variant text-xs block">Mã học sinh:</span>
                <span className="font-bold font-mono tabular-nums text-on-surface">{studentCode}</span>
              </div>
              <div>
                <span className="text-on-surface-variant text-xs block">Lớp học:</span>
                <span className="font-bold text-on-surface">{className}</span>
              </div>
              <div>
                <span className="text-on-surface-variant text-xs block">Kỳ thu học phí:</span>
                <span className="font-bold tabular-nums text-on-surface">
                  Tháng {fee.month}/{fee.year}
                </span>
              </div>
              {guardianName && (
                <div className="sm:col-span-2">
                  <span className="text-on-surface-variant text-xs block">Phụ huynh liên hệ:</span>
                  <span className="font-bold text-on-surface">
                    {guardianName}
                    {guardianPhone ? ` (${guardianPhone})` : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Fee breakdown table */}
          <div>
            <h4 className="text-[12px] font-extrabold text-on-surface-variant uppercase tracking-wider mb-3">
              2. Chi tiết các khoản thu
            </h4>
            <div className="border border-outline-variant/30 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-surface-container-low border-b border-outline-variant/30 font-bold text-on-surface-variant text-[12px] uppercase tracking-wider">
                    <th className="px-4 py-2.5">Khoản mục thu</th>
                    <th className="px-4 py-2.5 text-right">Số tiền (VNĐ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20 text-[13px] font-medium text-on-surface">
                  <tr>
                    <td className="px-4 py-2.5">Học phí cơ bản tháng {fee.month}</td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums">
                      {formatMoney(baseAmount)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Tiền ăn bán trú dinh dưỡng</td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums">
                      {formatMoney(mealAmount)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">
                      Phụ phí (Học phẩm, hoạt động ngoại khóa, đón muộn...)
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums">
                      {formatMoney(extraAmount)}
                    </td>
                  </tr>
                  {discountAmount > 0 && (
                    <tr className="text-emerald-700 dark:text-emerald-400 bg-emerald-500/5">
                      <td className="px-4 py-2.5">Miễn giảm học phí (Ưu đãi / Con giáo viên)</td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums">
                        -{formatMoney(discountAmount)}
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-surface-container-low font-bold border-t border-outline-variant/30 text-[14px]">
                    <td className="px-4 py-3 text-primary">TỔNG CỘNG CẦN ĐÓNG</td>
                    <td className="px-4 py-3 text-right tabular-nums text-primary">
                      {formatMoney(totalAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Payment Status Summary */}
          <div className="bg-surface-container-low border border-outline-variant/30 p-4 rounded-xl space-y-2.5">
            <div className="flex justify-between items-center text-[13px]">
              <span className="text-on-surface-variant font-medium">Hạn thanh toán:</span>
              <span className="font-bold tabular-nums text-on-surface">
                {formatDate(fee.due_date)}
              </span>
            </div>
            <div className="flex justify-between items-center text-[13px]">
              <span className="text-on-surface-variant font-medium">Số tiền đã đóng:</span>
              <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatMoney(paidAmount)}
              </span>
            </div>

            {remainingAmount > 0 && (
              <div className="flex justify-between items-center text-[13px] pt-1.5 border-t border-outline-variant/20 text-rose-700 dark:text-rose-400">
                <span className="font-bold">Số tiền còn thiếu:</span>
                <span className="font-bold tabular-nums">{formatMoney(remainingAmount)}</span>
              </div>
            )}

            {fee.paid_date && (
              <div className="flex justify-between items-center text-[13px]">
                <span className="text-on-surface-variant font-medium">Ngày thanh toán ghi nhận:</span>
                <span className="font-bold tabular-nums text-on-surface">
                  {formatDate(fee.paid_date)}
                </span>
              </div>
            )}
          </div>

          {/* Signature preview */}
          <div className="grid grid-cols-2 gap-6 pt-8 text-[12px] text-center font-medium">
            <div>
              <p className="font-bold uppercase tracking-wider text-on-surface-variant">
                Người nộp tiền
              </p>
              <p className="text-[12px] text-on-surface-variant/70 mt-1">(Ký, ghi rõ họ tên)</p>
              <div className="h-14" />
              <p className="font-bold text-on-surface">
                {guardianName || '....................................................'}
              </p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-wider text-on-surface-variant">
                Người thu tiền (Kế toán)
              </p>
              <p className="text-[12px] text-on-surface-variant/70 mt-1">(Ký, ghi rõ họ tên)</p>
              <div className="h-14" />
              <p className="font-bold text-primary">{accountantName}</p>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ ISOLATED A4 PRINT PORTAL (BIÊN LAI THU HỌC PHÍ) ═══ */}
      <PrintPortal>
        <div className="p-2 text-slate-900 font-inter space-y-6">
          <div className="flex justify-between items-start pb-4 border-b-2 border-slate-900">
            <div>
              <p className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                {schoolName}
              </p>
              {schoolAddress && (
                <p className="text-xs text-slate-700 mt-0.5">{schoolAddress}</p>
              )}
              {(schoolPhone || schoolEmail) && (
                <p className="text-xs text-slate-700">
                  {[schoolPhone ? `ĐT: ${schoolPhone}` : '', schoolEmail ? `Email: ${schoolEmail}` : '']
                    .filter(Boolean)
                    .join(' | ')}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Số biên lai
              </p>
              <p className="text-sm font-mono font-bold tabular-nums text-slate-900 mt-0.5">
                {receiptNumber}
              </p>
            </div>
          </div>

          <div className="text-center">
            <h1 className="text-xl font-extrabold uppercase tracking-wide text-slate-900">
              BIÊN LAI THU HỌC PHÍ
            </h1>
            <p className="text-xs font-semibold text-slate-700 mt-1 tabular-nums">
              Kỳ thu: Tháng {fee.month}/{fee.year}
              {fee.paid_date ? ` • Ngày thanh toán: ${formatDate(fee.paid_date)}` : ` • Hạn đóng: ${formatDate(fee.due_date)}`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-xs border border-slate-300 rounded-lg p-3.5">
            <div>
              <span className="text-slate-600">Họ và tên trẻ: </span>
              <strong className="text-slate-900">{studentName}</strong>
            </div>
            <div>
              <span className="text-slate-600">Mã học sinh: </span>
              <strong className="font-mono tabular-nums text-slate-900">{studentCode}</strong>
            </div>
            <div>
              <span className="text-slate-600">Lớp: </span>
              <strong className="text-slate-900">{className}</strong>
            </div>
            <div>
              <span className="text-slate-600">Phụ huynh: </span>
              <strong className="text-slate-900">
                {guardianName || '—'}
                {guardianPhone ? ` (${guardianPhone})` : ''}
              </strong>
            </div>
          </div>

          <table className="w-full text-xs border-collapse border border-slate-900">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-900 px-3 py-2 text-center w-12">STT</th>
                <th className="border border-slate-900 px-3 py-2 text-left">Nội dung khoản thu</th>
                <th className="border border-slate-900 px-3 py-2 text-right w-40">Số tiền (VNĐ)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-900 px-3 py-2 text-center tabular-nums">1</td>
                <td className="border border-slate-900 px-3 py-2">Học phí cơ bản tháng {fee.month}/{fee.year}</td>
                <td className="border border-slate-900 px-3 py-2 text-right font-semibold tabular-nums">
                  {formatMoney(baseAmount)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-3 py-2 text-center tabular-nums">2</td>
                <td className="border border-slate-900 px-3 py-2">Tiền ăn bán trú dinh dưỡng</td>
                <td className="border border-slate-900 px-3 py-2 text-right font-semibold tabular-nums">
                  {formatMoney(mealAmount)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-3 py-2 text-center tabular-nums">3</td>
                <td className="border border-slate-900 px-3 py-2">Phụ phí &amp; hoạt động ngoại khóa</td>
                <td className="border border-slate-900 px-3 py-2 text-right font-semibold tabular-nums">
                  {formatMoney(extraAmount)}
                </td>
              </tr>
              {discountAmount > 0 && (
                <tr>
                  <td className="border border-slate-900 px-3 py-2 text-center tabular-nums">4</td>
                  <td className="border border-slate-900 px-3 py-2">Miễn giảm học phí</td>
                  <td className="border border-slate-900 px-3 py-2 text-right font-semibold tabular-nums">
                    -{formatMoney(discountAmount)}
                  </td>
                </tr>
              )}
              <tr className="font-bold bg-slate-50">
                <td colSpan={2} className="border border-slate-900 px-3 py-2 text-right uppercase">
                  Tổng cộng phải thu
                </td>
                <td className="border border-slate-900 px-3 py-2 text-right tabular-nums">
                  {formatMoney(totalAmount)}
                </td>
              </tr>
              <tr className="font-bold">
                <td colSpan={2} className="border border-slate-900 px-3 py-2 text-right uppercase">
                  Đã thanh toán
                </td>
                <td className="border border-slate-900 px-3 py-2 text-right tabular-nums">
                  {formatMoney(paidAmount)}
                </td>
              </tr>
              <tr className="font-bold">
                <td colSpan={2} className="border border-slate-900 px-3 py-2 text-right uppercase">
                  Còn lại
                </td>
                <td className="border border-slate-900 px-3 py-2 text-right tabular-nums">
                  {formatMoney(remainingAmount)}
                </td>
              </tr>
            </tbody>
          </table>

          {(receipt?.note || fee.note) && (
            <p className="text-xs text-slate-700 italic">
              Ghi chú: {receipt?.note || fee.note}
            </p>
          )}

          <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-center">
            <div>
              <p className="font-bold uppercase">Người nộp tiền</p>
              <p className="italic text-slate-600 mt-0.5">(Ký, ghi rõ họ tên)</p>
              <div className="h-16" />
              <p className="font-semibold">{guardianName || '........................................'}</p>
            </div>
            <div>
              <p className="font-bold uppercase">Người thu tiền (Kế toán)</p>
              <p className="italic text-slate-600 mt-0.5">(Ký, ghi rõ họ tên)</p>
              <div className="h-16" />
              <p className="font-semibold">{accountantName}</p>
            </div>
          </div>
        </div>
      </PrintPortal>

      <ConfirmDialog
        open={isMarkPaidDialogOpen}
        onClose={() => setIsMarkPaidDialogOpen(false)}
        onConfirm={handleMarkPaid}
        title="Xác nhận thu đủ học phí"
        message={`Xác nhận đã thu đủ ${formatMoney(totalAmount)} học phí tháng ${fee.month}/${fee.year} của học sinh ${studentName}?`}
        confirmText="Xác nhận đã thu đủ"
        variant="info"
        isConfirming={isMarkingPaid}
      />

      <ConfirmDialog
        open={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Xóa phiếu thu học phí"
        message={`Bạn có chắc chắn muốn xóa hoàn toàn phiếu thu học phí tháng ${fee.month}/${fee.year} của học sinh ${studentName}? Hành động này sẽ xóa dữ liệu vĩnh viễn và không thể khôi phục.`}
        variant="danger"
        isConfirming={isDeleting}
      />
    </div>
  );
};
