import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  LogIn,
  GraduationCap,
  User,
  Lock,
  Users,
  Utensils,
  Calendar,
  HeartHandshake,
  LoaderCircle,
  Sun,
  Moon,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../stores/authStore';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';
import { Modal, Button } from '../components/ui';
import schoolLogo from '../assets/logo.jpg';

export function Login() {
  const navigate = useNavigate();
  const { setUser, setAccessToken, setLoading, setError, error } = useAuthStore();
  const { theme, setTheme } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [isForgotOpen, setIsForgotOpen] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      let loginEmail = email.trim();
      if (!loginEmail.includes('@')) {
        loginEmail = `${loginEmail.toLowerCase()}@doraemon.edu.vn`;
      }

      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: loginEmail,
          password,
        });

      if (authError) {
        if (
          authError.message === 'Invalid login credentials' ||
          authError.message === 'Email not confirmed'
        ) {
          throw new Error('Tài khoản hoặc mật khẩu không chính xác.');
        }
        throw authError;
      }

      if (!authData.session) {
        throw new Error('Không thể thiết lập phiên đăng nhập.');
      }

      const { data: profileData, error: profileError } = await supabase
        .from('users')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      const profile = profileData as any;

      if (profileError || !profile) {
        await supabase.auth.signOut();
        throw new Error(
          'Không tìm thấy hồ sơ người dùng. Liên hệ quản trị viên.'
        );
      }

      if (!profile.is_active) {
        await supabase.auth.signOut();
        throw new Error(
          'Tài khoản đã bị vô hiệu hóa. Liên hệ quản trị viên.'
        );
      }

      setAccessToken(authData.session.access_token);
      setUser({
        id: profile.id,
        email: profile.email,
        full_name: profile.full_name,
        role: profile.role,
        phone: profile.phone,
        avatar_url: profile.avatar_url,
        job_title: profile.job_title,
        is_active: profile.is_active,
        school_id: profile.school_id,
        must_change_password: profile.must_change_password ?? false,
      });
      setLoading(false);

      navigate(profile.role === 'parent' ? '/guardian' : '/', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Đã xảy ra lỗi không xác định'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex h-full w-full bg-background font-sans text-on-surface relative overflow-hidden select-none transition-colors duration-300">
      
      {/* ─── THEME SWITCHER (Top Right Minimal Bar) ─── */}
      <div className="absolute top-4 right-4 md:top-6 md:right-6 z-50 flex items-center gap-1 bg-surface/90 backdrop-blur-md p-1.5 rounded-full border border-outline-variant shadow-sm transition-colors">
        {[
          { value: 'light' as const, icon: Sun, title: 'Giao diện Sáng' },
          { value: 'dark' as const, icon: Moon, title: 'Giao diện Tối' },
        ].map(({ value, icon: Icon, title }) => (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            aria-label={title}
            aria-pressed={theme === value}
            className={cn(
              'min-h-9 min-w-9 flex items-center justify-center rounded-full transition-colors cursor-pointer',
              theme === value
                ? 'bg-primary text-on-primary shadow-xs font-bold'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
            )}
            title={title}
          >
            <Icon size={15} />
          </button>
        ))}
      </div>

      {/* ─── LEFT COLUMN: BRANDING & FEATURES (Hidden on Mobile) ─── */}
      <div className="hidden lg:flex w-1/2 flex-col justify-between relative overflow-hidden bg-surface-container-low/40 border-r border-outline-variant p-12 xl:p-16">
        {/* Soft radial gradient background (GPU-light, no heavy blur filter) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_90%_10%,color-mix(in_srgb,var(--color-primary)_14%,transparent)_0%,transparent_55%),radial-gradient(circle_at_10%_90%,rgba(56,189,248,0.12)_0%,transparent_50%)]"
        />
        
        {/* Top Branding Header */}
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-outline-variant bg-surface p-1.5 shadow-xs">
            {!logoError ? (
              <img src={schoolLogo} alt="Logo Trường Mầm Non Doraemon" width={40} height={40} decoding="async" onError={() => setLogoError(true)} className="h-full w-full object-contain rounded-lg" />
            ) : (
              <GraduationCap className="w-6 h-6 text-primary" aria-hidden="true" />
            )}
          </div>
          <div>
            <div className="font-black tracking-widest text-[16px] uppercase text-on-surface leading-tight">
              Doraemon<span className="text-primary"> Kids</span>
            </div>
            <div className="text-xs text-on-surface-variant font-bold tracking-wider uppercase mt-0.5">
              Hệ thống Quản lý Trường Mầm non
            </div>
          </div>
        </div>

        {/* Hero Content */}
        <div className="relative z-10 my-auto max-w-xl">
          <h1 className="text-4xl xl:text-5xl font-bold italic leading-[1.15] tracking-tight text-on-surface font-playfair">
            Ươm mầm <br />
            <span className="text-primary">
              tương lai hạnh phúc.
            </span>
          </h1>
          <p className="mt-4 text-[15px] xl:text-[16px] text-on-surface-variant font-medium leading-relaxed">
            Hệ thống quản lý thông minh giúp tối ưu hóa vận hành trường học, theo dõi sát sao sự phát triển của bé và kết nối phụ huynh chặt chẽ.
          </p>

          {/* Feature List */}
          <div className="mt-10 space-y-3.5">
            {/* Feature 1 */}
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-surface/85 border border-outline-variant/60 hover:bg-surface transition-colors duration-200 shadow-2xs">
              <div className="text-primary flex-shrink-0 bg-primary/10 p-2.5 rounded-xl">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[14px] font-bold text-on-surface">Quản lý Học sinh & Lớp học</h3>
                <p className="text-[12px] text-on-surface-variant mt-0.5 font-medium">Theo dõi hồ sơ học sinh, xếp lớp nhanh chóng và phân công giáo viên khoa học.</p>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-surface/85 border border-outline-variant/60 hover:bg-surface transition-colors duration-200 shadow-2xs">
              <div className="text-primary flex-shrink-0 bg-primary/10 p-2.5 rounded-xl">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[14px] font-bold text-on-surface">Dinh dưỡng & Sức khỏe</h3>
                <p className="text-[12px] text-on-surface-variant mt-0.5 font-medium">Lập thực đơn phong phú theo tuần, theo dõi chỉ số chiều cao, cân nặng định kỳ.</p>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-surface/85 border border-outline-variant/60 hover:bg-surface transition-colors duration-200 shadow-2xs">
              <div className="text-primary flex-shrink-0 bg-primary/10 p-2.5 rounded-xl">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[14px] font-bold text-on-surface">Kế hoạch Tuần & Hoạt động</h3>
                <p className="text-[12px] text-on-surface-variant mt-0.5 font-medium">Đồng bộ lịch học, hoạt động vui chơi và kế hoạch giảng dạy trực quan.</p>
              </div>
            </div>

            {/* Feature 4 */}
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-surface/85 border border-outline-variant/60 hover:bg-surface transition-colors duration-200 shadow-2xs">
              <div className="text-primary flex-shrink-0 bg-primary/10 p-2.5 rounded-xl">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[14px] font-bold text-on-surface">Kết nối & Tương tác Phụ huynh</h3>
                <p className="text-[12px] text-on-surface-variant mt-0.5 font-medium">Gửi thông báo nhanh chóng, điểm danh hàng ngày và tiếp nhận ý kiến hai chiều.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Info */}
        <div className="relative z-10 flex items-center gap-4 text-xs font-semibold text-on-surface-variant/80 tracking-wider uppercase">
          <span>Trường Mầm Non Doraemon</span>
          <span className="w-1 h-1 rounded-full bg-outline-variant"></span>
          <span>Hà Tĩnh</span>
        </div>
      </div>

      {/* ─── RIGHT COLUMN: LOGIN FORM ─── */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center items-center p-6 sm:p-12 relative bg-surface transition-colors duration-300">
        <div className="w-full max-w-[420px] lg:-mt-6">
          
          {/* Logo & Headers */}
          <div className="flex flex-col items-center text-center mb-7 w-full">
            <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-2xl border border-outline-variant bg-surface-container-low p-1.5 shadow-sm transition-transform hover:scale-105 duration-300">
              {!logoError ? (
                <img src={schoolLogo} alt="Logo Trường Mầm Non Doraemon" width={84} height={84} className="h-full w-full object-contain rounded-lg" />
              ) : (
                <GraduationCap className="w-10 h-10 text-primary" aria-hidden="true" />
              )}
            </div>
            
            <h2 className="text-xs font-black tracking-[0.18em] uppercase text-on-surface-variant/75 mb-1 flex justify-center w-full">
              Hà Tĩnh
            </h2>
            <h3 className="text-[20px] sm:text-[22px] font-bold italic tracking-wider uppercase leading-snug flex justify-center w-full text-primary font-playfair">
              Trường Mầm Non Doraemon
            </h3>
            <p className="mt-1 text-xs font-bold text-on-surface-variant/75 tracking-[0.12em] uppercase flex justify-center w-full">
              Hệ thống Quản lý tổng thể trường học
            </p>
          </div>

          {/* Divider */}
          <div className="flex items-center gap-4 mb-6">
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-outline-variant"></div>
            <span className="text-xs font-bold text-on-surface-variant/70 tracking-widest uppercase">Đăng nhập hệ thống</span>
            <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-outline-variant"></div>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="p-3 bg-error-container/40 text-error text-xs font-semibold rounded-xl border border-error-container flex items-center justify-center text-center">
                {error}
              </div>
            )}

            {/* Username Input */}
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Tên đăng nhập hoặc Email
              </label>
              <div className="relative flex items-center">
                <User size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant/70 pointer-events-none z-10" aria-hidden="true" />
                <input
                  id="email"
                  type="text"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Admin, số điện thoại hoặc email"
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-low/60 pl-10 pr-3.5 py-3 text-base md:text-sm text-on-surface placeholder:text-on-surface-variant/50 font-semibold focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/15 transition-colors"
                  disabled={isSubmitting}
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Mật khẩu
              </label>
              <div className="relative flex items-center">
                <Lock size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant/70 pointer-events-none z-10" aria-hidden="true" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-low/60 pl-10 pr-11 py-3 text-base md:text-sm text-on-surface placeholder:text-on-surface-variant/50 font-semibold focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/15 transition-colors"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-lg text-on-surface-variant/70 hover:text-on-surface transition-colors cursor-pointer z-10"
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {/* Quên mật khẩu */}
            <div className="flex justify-end items-center pt-1 pb-2">
              <button
                type="button"
                onClick={() => setIsForgotOpen(true)}
                className="text-xs font-bold text-primary hover:text-primary/80 transition-colors cursor-pointer py-1 px-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                Quên mật khẩu?
              </button>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || !email || !password}
              className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl bg-primary text-on-primary font-bold text-[14px] shadow-md shadow-primary/20 hover:brightness-105 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 transition-all duration-200 cursor-pointer"
            >
              {isSubmitting ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <>
                  <LogIn size={17} />
                  <span>Đăng nhập</span>
                </>
              )}
            </button>
          </form>

          {/* Slogan */}
          <div className="mt-12 text-center text-xs text-on-surface-variant/75 font-bold tracking-widest uppercase">
            AN TOÀN — YÊU THƯƠNG — TÔN TRỌNG
          </div>
        </div>
      </div>

      {/* Modal hướng dẫn cấp lại mật khẩu */}
      <Modal
        open={isForgotOpen}
        onClose={() => setIsForgotOpen(false)}
        title="Hướng dẫn cấp lại mật khẩu"
        size="sm"
        footer={
          <Button type="button" onClick={() => setIsForgotOpen(false)}>
            Đã hiểu
          </Button>
        }
      >
        <div className="space-y-3 text-sm text-on-surface-variant leading-relaxed pb-2">
          <p>
            Để bảo đảm an toàn dữ liệu học sinh và tài chính, hệ thống không tự động gửi mật khẩu qua liên kết công khai.
          </p>
          <div className="rounded-xl bg-surface-container-low border border-outline-variant/40 p-3.5 space-y-1.5 text-on-surface">
            <p className="font-bold text-xs uppercase tracking-wider text-primary">
              Quy trình cấp lại mật khẩu
            </p>
            <ul className="list-disc pl-4 space-y-1 text-xs text-on-surface-variant">
              <li>
                <strong>Giáo viên / Nhân viên:</strong> Liên hệ Ban Giám hiệu hoặc bộ phận Văn phòng Trường Mầm Non Doraemon (Hà Tĩnh) để được cấp mật khẩu tạm.
              </li>
              <li>
                <strong>Phụ huynh:</strong> Nhắn Giáo viên chủ nhiệm của bé để xác minh số điện thoại và nhận lại thông tin đăng nhập.
              </li>
              <li>
                Sau khi đăng nhập bằng mật khẩu tạm, hệ thống sẽ yêu cầu bạn đặt lại mật khẩu riêng.
              </li>
            </ul>
          </div>
        </div>
      </Modal>
    </div>
  );
}
