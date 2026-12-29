import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React, { useState } from 'react';
import { Modal } from './Modal';
import { Tabs } from './Tabs';
import { Table } from './Table';
import { PageHeader } from './PageHeader';
import { FilterToolbar } from './FilterToolbar';

describe('UI Primitives A11y & Behavior', () => {
  describe('Modal', () => {
    it('sets data-overlay-modal, closes on Escape, and restores previous focus', async () => {
      const onCloseSpy = vi.fn();
      function ModalHarness() {
        const [open, setOpen] = useState(false);
        return (
          <div>
            <button type="button" onClick={() => setOpen(true)}>
              Mở hộp thoại
            </button>
            <Modal
              open={open}
              onClose={() => {
                onCloseSpy();
                setOpen(false);
              }}
              title="Xác nhận thông tin"
            >
              <p>Nội dung hộp thoại</p>
            </Modal>
          </div>
        );
      }

      render(<ModalHarness />);
      const trigger = screen.getByRole('button', { name: 'Mở hộp thoại' });
      trigger.focus();
      expect(document.activeElement).toBe(trigger);

      fireEvent.click(trigger);

      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      const titleId = dialog.getAttribute('aria-labelledby');
      expect(titleId).toBeTruthy();
      expect(document.getElementById(titleId!)).toHaveTextContent('Xác nhận thông tin');
      expect(document.querySelector('[data-overlay-modal="true"]')).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(onCloseSpy).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(trigger);
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
    });
  });

  describe('Tabs', () => {
    it('supports roving tabIndex and ArrowRight / ArrowLeft / Home / End navigation', () => {
      const tabs = [
        { id: 'general', label: 'Chung' },
        { id: 'appearance', label: 'Giao diện' },
        { id: 'security', label: 'Bảo mật' },
      ];

      function TabsHarness() {
        const [active, setActive] = useState('general');
        return <Tabs tabs={tabs} activeTab={active} onChange={setActive} />;
      }

      render(<TabsHarness />);
      const tabGeneral = screen.getByRole('tab', { name: 'Chung' });
      const tabAppearance = screen.getByRole('tab', { name: 'Giao diện' });
      const tabSecurity = screen.getByRole('tab', { name: 'Bảo mật' });

      expect(tabGeneral).toHaveAttribute('aria-selected', 'true');
      expect(tabGeneral).toHaveAttribute('tabindex', '0');
      expect(tabAppearance).toHaveAttribute('tabindex', '-1');

      tabGeneral.focus();
      fireEvent.keyDown(tabGeneral, { key: 'ArrowRight' });
      expect(tabAppearance).toHaveAttribute('aria-selected', 'true');
      expect(document.activeElement).toBe(tabAppearance);

      fireEvent.keyDown(tabAppearance, { key: 'End' });
      expect(tabSecurity).toHaveAttribute('aria-selected', 'true');
      expect(document.activeElement).toBe(tabSecurity);

      fireEvent.keyDown(tabSecurity, { key: 'ArrowLeft' });
      expect(tabAppearance).toHaveAttribute('aria-selected', 'true');
      expect(document.activeElement).toBe(tabAppearance);

      fireEvent.keyDown(tabAppearance, { key: 'Home' });
      expect(tabGeneral).toHaveAttribute('aria-selected', 'true');
      expect(document.activeElement).toBe(tabGeneral);
    });
  });

  describe('Table', () => {
    it('renders sortable header button with aria-sort and activates rows with Enter', () => {
      const onRowClick = vi.fn();
      const rows = [
        { id: '1', name: 'Bé B' },
        { id: '2', name: 'Bé A' },
      ];

      render(
        <Table
          columns={[
            { key: 'name', header: 'Họ và tên', sortable: true },
          ]}
          data={rows}
          rowKey={(r) => r.id}
          onRowClick={onRowClick}
        />
      );

      const headerCell = screen.getByRole('columnheader', { name: 'Họ và tên' });
      expect(headerCell).toHaveAttribute('aria-sort', 'none');

      const sortButton = screen.getByRole('button', { name: 'Họ và tên' });
      fireEvent.click(sortButton);
      expect(headerCell).toHaveAttribute('aria-sort', 'ascending');

      fireEvent.click(sortButton);
      expect(headerCell).toHaveAttribute('aria-sort', 'descending');

      const dataRows = screen.getAllByRole('row').slice(1);
      expect(dataRows[0]).toHaveAttribute('tabindex', '0');
      fireEvent.keyDown(dataRows[0], { key: 'Enter' });
      expect(onRowClick).toHaveBeenCalledTimes(1);
      expect(onRowClick).toHaveBeenCalledWith({ id: '1', name: 'Bé B' });
    });
  });

  describe('PageHeader & FilterToolbar', () => {
    it('renders PageHeader heading and supports FilterToolbar search, clear, and extra filters', () => {
      function ToolbarHarness() {
        const [query, setQuery] = useState('');
        return (
          <div>
            <PageHeader
              title="Danh sách học sinh"
              subtitle="Quản lý hồ sơ năm học hiện tại"
              badge={<span>120 bé</span>}
              actions={<button type="button">Thêm mới</button>}
            />
            <FilterToolbar
              searchValue={query}
              onSearchChange={setQuery}
              searchPlaceholder="Tìm theo tên..."
              extraFilters={<div>Bộ lọc mở rộng</div>}
              hasActiveFilters={query.length > 0}
              onReset={() => setQuery('')}
            />
          </div>
        );
      }

      render(<ToolbarHarness />);

      const heading = screen.getByRole('heading', { level: 1, name: 'Danh sách học sinh' });
      expect(heading).toBeInTheDocument();
      expect(screen.getByText('Quản lý hồ sơ năm học hiện tại')).toBeInTheDocument();
      expect(screen.getByText('120 bé')).toBeInTheDocument();

      const searchInput = screen.getByPlaceholderText('Tìm theo tên...');
      fireEvent.change(searchInput, { target: { value: 'Minh' } });
      expect(searchInput).toHaveValue('Minh');

      const clearBtn = screen.getByRole('button', { name: 'Xóa tìm kiếm' });
      fireEvent.click(clearBtn);
      expect(searchInput).toHaveValue('');

      expect(screen.queryByText('Bộ lọc mở rộng')).not.toBeInTheDocument();
      const extraToggle = screen.getByRole('button', { name: 'Bộ lọc' });
      fireEvent.click(extraToggle);
      expect(screen.getByText('Bộ lọc mở rộng')).toBeInTheDocument();
    });
  });
});
