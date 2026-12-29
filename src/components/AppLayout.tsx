import { Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileHeader } from './MobileHeader';
import { MobileBottomNav } from './MobileBottomNav';
import { MobileMoreSheet } from './MobileMoreSheet';
import { MobileQuickActionModal } from './mobile/MobileQuickActionModal';
import { useUIStore } from '../stores/uiStore';
import { useAuthStore } from '../stores/authStore';
import { signOut } from '../lib/supabase';
import { api } from '../lib/api';
import { SlidePanelContainer } from './ui';
import { cn } from '../lib/utils';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Quản trị viên',
  teacher: 'Giáo viên',
  staff: 'Nhân viên',
  parent: 'Phụ huynh',
};

/**
 * Main application layout with responsive shell:
 * - Desktop: Sidebar + Topbar
 * - Mobile: MobileHeader + MobileBottomNav + MobileMoreSheet
 */
export function AppLayout() {
  const navigate = useNavigate();
  const {
    sidebarCollapsed,
    mobileMoreOpen,
    setMobileMoreOpen,
    mobileQuickActionOpen,
    setMobileQuickActionOpen,
    toggleSidebar,
  } = useUIStore();
  const { user, logout } = useAuthStore();

  // Shared unread notifications query (same cache key as Sidebar)
  const { data: unreadCountRes } = useQuery({
    queryKey: ['sidebar-unread-count', user?.school_id],
    queryFn: () =>
      api.count('notifications', {
        filters: { is_read: false, school_id: user?.school_id },
      }),
    enabled: !!user?.school_id,
    refetchInterval: 30_000,
  });
  const unreadCount = unreadCountRes?.data || 0;

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (err) {
      console.warn('[AppLayout] Failed to sign out from Supabase:', err);
    } finally {
      logout();
    }
  };

  const roleLabel = user ? ROLE_LABELS[user.role] || 'Nhân viên' : '';

  return (
    <div className="flex bg-background h-full w-full font-inter text-on-surface overflow-hidden">
      {/* Sidebar (desktop only) */}
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
        user={
          user
            ? {
                name: user.full_name,
                role: roleLabel,
                avatar: user.avatar_url || undefined,
              }
            : undefined
        }
      />

      {/* Mobile Header (dedicated for small screens < md) */}
      <MobileHeader
        unreadCount={unreadCount}
        onOpenNotifications={() => navigate('/notifications')}
      />

      {/* Desktop Topbar (screens >= md) */}
      <div className="hidden md:block print:hidden">
        <Topbar
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={toggleSidebar}
          user={
            user
              ? {
                  name: user.full_name,
                  role: roleLabel,
                  avatar: user.avatar_url || undefined,
                }
              : undefined
          }
          onLogout={handleLogout}
        />
      </div>

      {/* Main Content */}
      <main
        className={cn(
          'flex-1 pt-[calc(3.5rem+env(safe-area-inset-top))] md:pt-[96px] h-full overflow-y-auto px-3 md:px-8 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8 transition-[margin] duration-250 [-webkit-overflow-scrolling:touch]',
          sidebarCollapsed ? 'md:ml-[72px]' : 'md:ml-[280px]'
        )}
      >
        <div className="mx-auto max-w-7xl">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom tab bar & bottom sheets */}
      <MobileBottomNav />
      <MobileMoreSheet isOpen={mobileMoreOpen} onClose={() => setMobileMoreOpen(false)} />
      <MobileQuickActionModal isOpen={mobileQuickActionOpen} onClose={() => setMobileQuickActionOpen(false)} />

      {/* SlidePanel Container */}
      <SlidePanelContainer isSidebarCollapsed={sidebarCollapsed} />
    </div>
  );
}
