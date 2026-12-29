import { Check, Monitor, Moon, RotateCcw, Sun } from "lucide-react";
import {
  useTheme,
  PRIMARY_COLORS,
  DENSITY_OPTIONS,
} from "../../context/ThemeContext";
import { cn } from "../../lib/utils";
import { Button } from "../ui";

export function AppearanceSettingsTab() {
  const {
    theme,
    setTheme,
    primaryColor,
    setPrimaryColor,
    density,
    setDensity,
  } = useTheme();

  const handleResetDefault = () => {
    setTheme("light");
    setPrimaryColor("blue");
    setDensity("standard");
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-outline-variant/40">
        <div>
          <h2 className="text-lg font-bold text-on-surface">
            Giao diện & Hiển thị
          </h2>
          <p className="text-sm text-on-surface-variant mt-0.5">
            Tuỳ chỉnh chế độ sáng/tối, mật độ bảng biểu trên máy tính và màu nhấn
            thương hiệu.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
          onClick={handleResetDefault}
        >
          Mặc định Doraemon
        </Button>
      </div>

      {/* 1. Chế độ nền Sáng / Tối */}
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-bold text-on-surface">Chế độ nền</h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Chế độ tối giúp dịu mắt khi giáo viên làm việc vào buổi tối.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
          {[
            {
              id: "light" as const,
              label: "Giao diện Sáng",
              desc: "Nền sáng tinh gọn, tương phản cao ban ngày",
              icon: Sun,
            },
            {
              id: "dark" as const,
              label: "Giao diện Tối",
              desc: "Nền tối dịu mắt cho môi trường ánh sáng yếu",
              icon: Moon,
            },
          ].map(({ id, label, desc, icon: Icon }) => {
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                aria-pressed={active}
                className={cn(
                  "min-h-16 flex items-start gap-3 p-4 rounded-2xl border text-left transition-colors cursor-pointer",
                  active
                    ? "bg-primary-container/50 border-primary text-on-surface shadow-xs"
                    : "bg-surface-container-low border-outline-variant/60 text-on-surface-variant hover:bg-surface-container"
                )}
              >
                <div
                  className={cn(
                    "w-9 h-9 rounded-xl flex items-center justify-center shrink-0",
                    active
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container-high text-on-surface-variant"
                  )}
                >
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-on-surface">{label}</div>
                  <div className="text-xs text-on-surface-variant mt-0.5">
                    {desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Mật độ hiển thị Desktop (1:1 không dùng scale transform) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Monitor className="w-4 h-4 text-primary shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-on-surface">
              Mật độ hiển thị trên máy tính
            </h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Điều chỉnh kích thước chữ & khoảng cách chuẩn 1:1 (không làm mờ hay
              lệch bản in). Trên điện thoại luôn giữ tỷ lệ chạm chuẩn 44px.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl">
          {DENSITY_OPTIONS.map((opt) => {
            const active = density === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDensity(opt.id)}
                aria-pressed={active}
                className={cn(
                  "min-h-16 flex flex-col justify-between p-4 rounded-2xl border text-left transition-colors cursor-pointer",
                  active
                    ? "bg-primary-container/50 border-primary shadow-xs"
                    : "bg-surface-container-low border-outline-variant/60 hover:bg-surface-container"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-on-surface">
                    {opt.label}
                  </span>
                  {active && (
                    <span className="w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center">
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <span className="text-xs text-on-surface-variant mt-1">
                  {opt.desc}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Màu chủ đạo */}
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-bold text-on-surface">Màu chủ đạo</h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Khuyến nghị giữ <strong>Xanh Doraemon</strong> để đồng bộ bộ nhận
            diện thương hiệu nhà trường.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-w-2xl">
          {PRIMARY_COLORS.map(({ id, name, hex }) => {
            const active = primaryColor === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPrimaryColor(id)}
                aria-label={`Chọn màu chủ đạo ${name}`}
                aria-pressed={active}
                className={cn(
                  "min-h-12 flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer text-left",
                  active
                    ? "border-primary bg-primary-container/40 shadow-xs"
                    : "border-outline-variant/60 bg-surface-container-low hover:bg-surface-container"
                )}
              >
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 border border-black/10"
                  style={{ backgroundColor: hex }}
                >
                  {active && (
                    <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />
                  )}
                </span>
                <span className="text-xs font-semibold text-on-surface truncate">
                  {name}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
