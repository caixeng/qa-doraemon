import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PrintPortal } from './PrintPortal';
import { Avatar } from './Avatar';
import { FeeDetailPanel } from '../details/FeeDetailPanel';
import { SlidePanelProvider } from '../../context/SlidePanelContext';

const { getByIdMock, getAllMock, updateMock, removeMock, fetchReceiptMock } = vi.hoisted(() => ({
  getByIdMock: vi.fn(),
  getAllMock: vi.fn(),
  updateMock: vi.fn(),
  removeMock: vi.fn(),
  fetchReceiptMock: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  api: {
    getById: getByIdMock,
    getAll: getAllMock,
    update: updateMock,
    remove: removeMock,
    callRpc: vi.fn(),
  },
}));

vi.mock('../../lib/receipt', () => ({
  fetchReceipt: fetchReceiptMock,
}));

vi.mock('../../lib/zalo', () => ({
  zaloEnabled: false,
  zalo: {
    sendFeeReminder: vi.fn(),
  },
}));

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <SlidePanelProvider>{ui}</SlidePanelProvider>
    </QueryClientProvider>
  );
}

describe('Phase 5 PrintPortal, FeeDetailPanel & Image Polish', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete document.body.dataset.hasPrintPortal;
    delete document.body.dataset.printPortalCount;
  });

  describe('PrintPortal', () => {
    it('mounts into document.body with ref-counted data-has-print-portal lifecycle', () => {
      const first = render(
        <PrintPortal>
          <p>Biên lai 1</p>
        </PrintPortal>
      );

      expect(document.body.dataset.hasPrintPortal).toBe('true');
      expect(document.body.dataset.printPortalCount).toBe('1');
      expect(document.querySelector('[data-print-portal="true"]')).toHaveTextContent('Biên lai 1');

      const second = render(
        <PrintPortal>
          <p>Biên lai 2</p>
        </PrintPortal>
      );

      expect(document.body.dataset.printPortalCount).toBe('2');

      first.unmount();
      expect(document.body.dataset.hasPrintPortal).toBe('true');
      expect(document.body.dataset.printPortalCount).toBe('1');

      second.unmount();
      expect(document.body.dataset.hasPrintPortal).toBeUndefined();
      expect(document.body.dataset.printPortalCount).toBeUndefined();
      expect(document.querySelector('[data-print-portal="true"]')).toBeNull();
    });
  });

  describe('FeeDetailPanel', () => {
    const sampleFee = {
      id: 'fee-12345678',
      student_id: 'stu-1',
      month: 4,
      year: 2026,
      base_amount: 1500000,
      meal_amount: 600000,
      extra_amount: 100000,
      discount: 0,
      total_amount: 2200000,
      paid_amount: 0,
      status: 'pending',
      due_date: '2026-04-15',
      paid_date: null,
      note: 'Thu học phí tháng 4',
      students: {
        id: 'stu-1',
        full_name: 'Nguyễn Minh An',
        student_code: 'HS2026001',
        classes: { name: 'Mầm 1' },
        guardians: [
          {
            id: 'g-1',
            full_name: 'Nguyễn Văn Bình',
            phone: '0912345678',
            is_primary: true,
          },
        ],
      },
      users: { full_name: 'Trần Thị Kế Toán' },
    };

    const sampleReceipt = {
      receipt_number: 'BL-2026-04-001',
      fee_id: 'fee-12345678',
      paid_date: null,
      month: 4,
      year: 2026,
      due_date: '2026-04-15',
      status: 'pending',
      base_amount: 1500000,
      meal_amount: 600000,
      extra_amount: 100000,
      discount: 0,
      total_amount: 2200000,
      paid_amount: 0,
      remaining: 2200000,
      note: 'Thu học phí tháng 4',
      student: {
        id: 'stu-1',
        full_name: 'Nguyễn Minh An',
        student_code: 'HS2026001',
        date_of_birth: '2022-05-10',
        class_name: 'Mầm 1',
        grade_level: 'mam',
      },
      guardian: {
        full_name: 'Nguyễn Văn Bình',
        relationship: 'bo',
        phone: '0912345678',
      },
      school: {
        name: 'Trường Mầm Non Doraemon – Hà Tĩnh',
        address: 'Số 12 Nguyễn Du, TP. Hà Tĩnh',
        phone: '0239 385 6789',
        email: 'lienhe@doraemon.edu.vn',
        principal_name: 'Lê Thị Hiệu Trưởng',
      },
      created_by: {
        full_name: 'Trần Thị Kế Toán',
        email: 'ketoan@doraemon.edu.vn',
      },
    };

    it('renders real school receipt inside PrintPortal without hardcoded HCMC info and gates mark-paid behind ConfirmDialog', async () => {
      getByIdMock.mockResolvedValue({ data: sampleFee, error: null });
      getAllMock.mockResolvedValue({ data: { data: [sampleReceipt.school] }, error: null });
      fetchReceiptMock.mockResolvedValue(sampleReceipt);
      updateMock.mockResolvedValue({ data: { ...sampleFee, status: 'paid' }, error: null });

      renderWithProviders(<FeeDetailPanel feeId="fee-12345678" />);

      await waitFor(() => {
        expect(screen.getAllByText(/Trường Mầm Non Doraemon – Hà Tĩnh/i).length).toBeGreaterThan(0);
      });

      // Ensure fake HCMC data is completely gone
      expect(document.body.textContent).not.toContain('Hồ Chí Minh');
      expect(document.body.textContent).not.toContain('0909 123 456');

      // PrintPortal contains official receipt header & number
      const portal = document.querySelector('[data-print-portal="true"]');
      expect(portal).not.toBeNull();
      expect(portal).toHaveTextContent('BIÊN LAI THU HỌC PHÍ');
      expect(portal).toHaveTextContent('BL-2026-04-001');
      expect(portal).toHaveTextContent('Số 12 Nguyễn Du, TP. Hà Tĩnh');

      // Mark-paid requires ConfirmDialog confirmation before calling api.update
      const markPaidBtn = screen.getByRole('button', { name: /Xác nhận đã thu đủ học phí/i });
      fireEvent.click(markPaidBtn);

      expect(updateMock).not.toHaveBeenCalled();
      expect(await screen.findByText('Xác nhận thu đủ học phí')).toBeInTheDocument();

      const confirmBtn = screen.getByRole('button', { name: 'Xác nhận đã thu đủ' });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(updateMock).toHaveBeenCalledWith(
          'tuition_fees',
          'fee-12345678',
          expect.objectContaining({
            paid_amount: 2200000,
            status: 'paid',
          })
        );
      });
    });
  });

  describe('Avatar image attributes', () => {
    it('renders explicit width, height, loading="lazy", and decoding="async"', () => {
      render(
        <Avatar
          src="https://example.com/avatar.jpg"
          alt="Bé Minh An"
          size="lg"
        />
      );

      const img = screen.getByRole('img', { name: 'Bé Minh An' });
      expect(img).toHaveAttribute('width', '48');
      expect(img).toHaveAttribute('height', '48');
      expect(img).toHaveAttribute('loading', 'lazy');
      expect(img).toHaveAttribute('decoding', 'async');
    });
  });
});
