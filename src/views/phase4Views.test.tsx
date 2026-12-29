import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import {
  GuardianPortal,
  getRelationshipLabel,
} from "./GuardianPortal";
import { StudentRollCallWorkspace } from "../components/attendance/StudentRollCallWorkspace";
import { Health } from "./Health";

const mockAuthState: { user: any } = {
  user: {
    id: "user-1",
    email: "parent@doraemon.edu.vn",
    full_name: "Phụ huynh A",
    role: "parent",
    school_id: "00000000-0000-0000-0000-000000000001",
  },
};

vi.mock("../stores/authStore", () => ({
  useAuthStore: (selector?: any) =>
    selector ? selector(mockAuthState) : mockAuthState,
}));

vi.mock("../context/SlidePanelContext", () => ({
  useSlidePanel: () => ({
    openPanel: vi.fn(),
    closePanel: vi.fn(),
  }),
}));

vi.mock("../hooks/useClassesList", () => ({
  useClassesList: () => ({
    classesList: [{ id: "cls-1", name: "Mầm 1", grade_level: "mam" }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    selectedAcademicYearId: "year-1",
  }),
}));

const mockGuardianRows: any[] = [];
const mockFeeRows: any[] = [];

vi.mock("../lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "guardians") {
        return {
          select: () => ({
            eq: () => Promise.resolve({ data: mockGuardianRows, error: null }),
          }),
        };
      }
      if (table === "tuition_fees") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                order: () => ({
                  limit: () => Promise.resolve({ data: mockFeeRows, error: null }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "attendance") {
        return {
          select: () => ({
            eq: () => ({
              gte: () => ({
                order: () => Promise.resolve({ data: [], error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "health_records") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: () => Promise.resolve({ data: [], error: null }),
              }),
            }),
          }),
        };
      }
      return {
        select: () => Promise.resolve({ data: [], error: null }),
      };
    },
  },
}));

const mockApiCreate = vi.fn().mockResolvedValue({ data: null, error: null });
const mockApiUpdate = vi.fn().mockResolvedValue({ data: null, error: null });

vi.mock("../lib/api", () => ({
  api: {
    getAll: vi.fn().mockResolvedValue({
      data: { data: [], count: 0 },
      error: null,
      count: 0,
    }),
    create: (...args: any[]) => mockApiCreate(...args),
    update: (...args: any[]) => mockApiUpdate(...args),
  },
}));

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Phase 4 Views & Unlocks", () => {
  beforeEach(() => {
    mockGuardianRows.length = 0;
    mockFeeRows.length = 0;
    mockApiCreate.mockClear();
    mockApiUpdate.mockClear();
  });

  describe("GuardianPortal", () => {
    it("maps raw relationship codes to Vietnamese labels", () => {
      expect(getRelationshipLabel("me")).toBe("Mẹ");
      expect(getRelationshipLabel("cha")).toBe("Bố");
      expect(getRelationshipLabel("ong")).toBe("Ông");
      expect(getRelationshipLabel("ba")).toBe("Bà");
      expect(getRelationshipLabel(null)).toBe("Phụ huynh");
    });

    it("renders EmptyState when parent has no linked students", async () => {
      mockAuthState.user = {
        id: "parent-1",
        full_name: "Phụ huynh chưa liên kết",
        email: "parent@doraemon.edu.vn",
        role: "parent",
      };

      renderWithProviders(<GuardianPortal />);

      expect(
        await screen.findByText("Chưa liên kết hồ sơ của bé")
      ).toBeInTheDocument();
    });

    it("renders Còn phải đóng and mapped relationship label when student is linked", async () => {
      mockAuthState.user = {
        id: "parent-2",
        full_name: "Mẹ Bé An",
        email: "me@doraemon.edu.vn",
        role: "parent",
      };
      mockGuardianRows.push({
        student_id: "stu-1",
        relationship: "me",
        students: {
          id: "stu-1",
          full_name: "Bé An",
          student_code: "HS001",
          date_of_birth: "2022-05-01",
          gender: "female",
          status: "active",
          profile_image_url: null,
        },
      });
      mockFeeRows.push({
        id: "fee-1",
        month: 12,
        year: 2026,
        total_amount: 2500000,
        paid_amount: 1000000,
        status: "partial",
        due_date: "2026-12-10",
        paid_date: null,
      });

      renderWithProviders(<GuardianPortal />);

      expect(await screen.findByText("Bé An")).toBeInTheDocument();
      expect(screen.getByText("Mẹ")).toBeInTheDocument();
      expect(await screen.findByText("Còn phải đóng")).toBeInTheDocument();
    });
  });

  describe("StudentRollCallWorkspace", () => {
    it("renders all 5 attendance statuses and confirms before bulk absent", async () => {
      const students: any[] = [
        {
          id: "s1",
          full_name: "Bé An",
          student_code: "HS001",
          profile_image_url: null,
        },
      ];

      renderWithProviders(
        <StudentRollCallWorkspace
          classId="cls-1"
          students={students}
          selectedDate={new Date("2026-12-29")}
          viewMode="grid"
          onViewModeChange={vi.fn()}
          currentUserId="teacher-1"
        />
      );

      expect(
        await screen.findByRole("button", { name: "Có mặt" })
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Vắng KP" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Đi trễ" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Có phép" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Nghỉ ốm" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Ghi chú cho Bé An" })
      ).toBeInTheDocument();

      // Clicking "Tất cả Vắng" must show ConfirmDialog first, not call API directly
      fireEvent.click(screen.getByRole("button", { name: /Tất cả Vắng/i }));
      expect(
        await screen.findByText("Đánh dấu tất cả học sinh Vắng?")
      ).toBeInTheDocument();
      expect(mockApiCreate).not.toHaveBeenCalled();
    });
  });

  describe("Standalone Health unlock", () => {
    it("shows Ghi nhận lượt khám button for teacher without classId prop", async () => {
      mockAuthState.user = {
        id: "t1",
        full_name: "Cô Lan",
        role: "teacher",
      };

      renderWithProviders(<Health />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Ghi nhận lượt khám/i })
        ).toBeInTheDocument();
      });
    });

    it("hides Ghi nhận lượt khám button for read-only staff role", async () => {
      mockAuthState.user = {
        id: "st1",
        full_name: "Nhân viên A",
        role: "staff",
      };

      renderWithProviders(<Health />);

      await waitFor(() => {
        expect(screen.getByText("Sức khỏe & Phát triển")).toBeInTheDocument();
      });
      expect(
        screen.queryByRole("button", { name: /Ghi nhận lượt khám/i })
      ).not.toBeInTheDocument();
    });
  });
});
