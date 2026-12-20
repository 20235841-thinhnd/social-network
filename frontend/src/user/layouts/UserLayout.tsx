import {
  Bell,
  Bookmark,
  ChevronDown,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { useConversations, useUnreadNotificationCount } from '../hooks/useSocialQueries';
import { Avatar, Button } from '../components/ui';
import { NotificationBell } from '../components/notifications/NotificationBell';
import { BookmarksProvider } from '../hooks/useBookmarks';
import { ThemeToggle } from '../../shared/theme/ThemeToggle';

const navItems = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/friends', label: 'Friends', icon: UsersRound },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/messages', label: 'Messages', icon: MessageCircle },
  { to: '/saved', label: 'Saved posts', icon: Bookmark },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function UserLayout() {
  const { user, logout } = useAuth();
  const { data: unreadData } = useUnreadNotificationCount();
  const { data: conversations } = useConversations();
  const unread = unreadData?.count ?? 0;
  const unreadMessages =
    conversations?.reduce((sum, item) => sum + (item.unreadCount || 0), 0) ?? 0;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-violet-50 text-violet-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`;

  useEffect(() => {
    if (!accountOpen) return;
    const close = (event: MouseEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [accountOpen]);

  const navigation = (
    <>
      <nav className="space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={navClass}
            onClick={() => setMobileOpen(false)}
          >
            <span className="relative">
              <Icon className="size-5" />
              {label === 'Notifications' && unread > 0 && (
                <span className="absolute -right-2 -top-2 grid min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] text-white">
                  {unread}
                </span>
              )}
              {label === 'Messages' && unreadMessages > 0 && (
                <span
                  aria-label="Unread messages"
                  className="absolute -right-1 -top-1 size-2.5 rounded-full bg-rose-500 ring-2 ring-white"
                />
              )}
            </span>
            {label}
          </NavLink>
        ))}
        {(user?.role === 'admin' || user?.role === 'ADMIN') && (
          <NavLink to="/admin" className={navClass} onClick={() => setMobileOpen(false)}>
            <ShieldCheck className="size-5" />
            Admin
          </NavLink>
        )}
      </nav>
      <div className="mt-auto border-t border-slate-200 pt-4">
        <button
          onClick={() => navigate(`/profile/${user?.id}`)}
          className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-slate-100"
        >
          <Avatar src={user?.avatar} name={user?.name ?? 'User'} />
          <span className="min-w-0 flex-1">
            <strong className="block truncate text-sm text-slate-900">{user?.name}</strong>
            <span className="block truncate text-xs text-slate-500">@{user?.username}</span>
          </span>
        </button>
        <Button
          variant="ghost"
          className="mt-2 w-full justify-start"
          onClick={() => {
            logout();
            navigate('/login');
          }}
        >
          <LogOut className="size-4" />
          Log out
        </Button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#f7f8fc]">
      <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-[1440px] items-center gap-4 px-4 lg:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-slate-600 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <NavLink
            to="/"
            className="flex items-center gap-2 font-black tracking-tight text-slate-950"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-violet-600 text-lg text-white shadow-lg shadow-violet-200">
              C
            </span>
            <span className="hidden text-lg sm:block">circlo</span>
          </NavLink>
          <button
            onClick={() => navigate('/search')}
            aria-label="Search people"
            className="mx-auto flex min-w-0 max-w-md flex-1 items-center justify-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-sm text-slate-400 hover:bg-slate-200/70 sm:justify-start sm:px-4"
          >
            <Search className="size-4" />
            <span className="hidden sm:inline">Search people</span>
          </button>
          <ThemeToggle />
          <NotificationBell />
          <div ref={accountRef} className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setAccountOpen(current => !current)}
              aria-expanded={accountOpen}
              className="flex items-center gap-2 rounded-xl p-1.5 pr-2 text-left hover:bg-slate-100"
            >
              <Avatar src={user?.avatar} name={user?.name ?? 'User'} size="sm" />
              <span className="hidden max-w-28 truncate text-sm font-bold text-slate-800 md:block">
                {user?.name}
              </span>
              <ChevronDown className="size-4 text-slate-400" />
            </button>
            {accountOpen && (
              <div className="absolute right-0 top-12 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <NavLink
                  to={`/profile/${user?.id}`}
                  onClick={() => setAccountOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <UserRound className="size-4" />
                  View profile
                </NavLink>
                <NavLink
                  to="/settings"
                  onClick={() => setAccountOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Settings className="size-4" />
                  Account settings
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="size-4" />
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1440px] pt-16">
        <aside className="fixed bottom-0 top-16 hidden w-64 flex-col border-r border-slate-200/80 bg-white p-5 lg:flex">
          {navigation}
        </aside>
        <main className="min-w-0 flex-1 pb-16 lg:ml-64 lg:pb-0">
          <div className="mx-auto max-w-4xl p-4 sm:p-6 lg:p-8">
            <BookmarksProvider key={user?.id ?? 'guest'}>
              <Outlet />
            </BookmarksProvider>
          </div>
        </main>
      </div>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            onClick={e => e.stopPropagation()}
            className="flex h-full w-72 max-w-full flex-col overflow-y-auto bg-white p-5 shadow-2xl"
          >
            <div className="mb-8 flex items-center justify-between">
              <strong className="text-xl text-slate-950">circlo</strong>
              <button onClick={() => setMobileOpen(false)}>
                <X className="size-5" />
              </button>
            </div>
            {navigation}
          </aside>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-slate-200 bg-white px-2 lg:hidden">
        {navItems.slice(0, 5).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `relative flex min-w-14 flex-col items-center gap-1 text-[10px] font-semibold ${isActive ? 'text-violet-700' : 'text-slate-500'}`
            }
          >
            <Icon className="size-5" />
            {label}
            {label === 'Notifications' && unread > 0 && (
              <span className="absolute right-2 top-0 size-2 rounded-full bg-rose-500" />
            )}
            {label === 'Messages' && unreadMessages > 0 && (
              <span
                aria-label="Unread messages"
                className="absolute right-2 top-0 size-2 rounded-full bg-rose-500"
              />
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
