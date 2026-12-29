import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { supabase } from '../lib/supabase';
import { ForcePasswordChange } from './ForcePasswordChange';

interface ProtectedRouteProps {
  children: ReactNode;
  /** Roles allowed to access this route. If empty, any authenticated user can access. */
  allowedRoles?: ('admin' | 'teacher' | 'staff' | 'parent')[];
}

/**
 * Wrapper component that protects routes from unauthenticated access.
 * Redirects to /login if not authenticated.
 * Optionally checks role-based access.
 */
export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading, setUser, setAccessToken, setLoading } =
    useAuthStore();
  const location = useLocation();

  useEffect(() => {
    let cancelled = false;

    // Always re-verify active session & latest profile from server on mount
    // so deactivated accounts, role changes, or must_change_password cannot be
    // bypassed via stale localStorage state.
    const checkSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (cancelled) return;

        if (session?.user) {
          const { data: profile } = (await supabase
            .from('users')
            .select('*')
            .eq('id', session.user.id)
            .single()) as { data: any; error: any };

          if (cancelled) return;

          if (profile && profile.is_active) {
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
            setAccessToken(session.access_token);
          } else {
            // Profile not found or inactive
            await supabase.auth.signOut();
            if (!cancelled) {
              setUser(null);
              setAccessToken(null);
            }
          }
        } else {
          setUser(null);
          setAccessToken(null);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          setAccessToken(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    checkSession();

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (cancelled) return;

      if (event === 'SIGNED_OUT' || !session) {
        setUser(null);
        setAccessToken(null);
        setLoading(false);
      } else if (event === 'SIGNED_IN' && session) {
        setAccessToken(session.access_token);
        checkSession();
      } else if (event === 'TOKEN_REFRESHED' && session) {
        setAccessToken(session.access_token);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [setUser, setAccessToken, setLoading]);

  // Show loading spinner while checking auth state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
          <p className="text-on-surface-variant text-sm animate-pulse">
            Đang tải...
          </p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Tài khoản mới cấp mật khẩu tạm: chặn toàn app tới khi tự đặt mật khẩu
  if (user.must_change_password) {
    return <ForcePasswordChange />;
  }

  // Check role-based access
  if (allowedRoles && allowedRoles.length > 0) {
    if (!allowedRoles.includes(user.role)) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center p-8 max-w-md">
            <div className="w-16 h-16 bg-error-container rounded-full flex items-center justify-center mx-auto mb-4">
              <ShieldAlert className="w-8 h-8 text-error" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-on-surface mb-2">
              Không có quyền truy cập
            </h2>
            <p className="text-on-surface-variant text-sm">
              Bạn không có quyền truy cập trang này. Vui lòng liên hệ quản trị
              viên nếu cần hỗ trợ.
            </p>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}
