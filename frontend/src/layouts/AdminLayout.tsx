import {
  ChevronLeft,
  FileWarning,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Newspaper,
  Settings,
  ShieldCheck,
  UsersRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { AdminNotificationBell } from "../components/admin/AdminNotificationBell";
import { Avatar } from "../components/ui";
import { useAuth } from "../hooks/useAuth";

const adminNavigation = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Users", icon: UsersRound },
  { to: "/admin/posts", label: "Posts", icon: Newspaper },
  { to: "/admin/comments", label: "Comments", icon: MessageSquareText },
  { to: "/admin/reports", label: "Reports", icon: FileWarning },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const current =
    adminNavigation.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    )?.label ?? "Admin";

  const sidebar = (
    <>
      <div className="flex h-16 items-center gap-3 border-b border-slate-800 px-5">
        <span className="grid size-9 place-items-center rounded-xl bg-violet-500 font-black text-white">
          C
        </span>
        <div>
          <strong className="block text-sm text-white">Circlo Admin</strong>
          <span className="text-[11px] text-slate-400">Operations console</span>
        </div>
      </div>
      <nav className="flex-1 space-y-1 p-4">
        {adminNavigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? "bg-violet-500 text-white shadow-lg shadow-violet-950/20"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`
            }
          >
            <Icon className="size-5" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-slate-800 p-4">
        <button
          onClick={() => navigate("/")}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <ChevronLeft className="size-4" />
          Back to user app
        </button>
        <button
          onClick={() => {
            logout();
            navigate("/login");
          }}
          className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-400 hover:bg-rose-950/40 hover:text-rose-300"
        >
          <LogOut className="size-4" />
          Log out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-slate-100">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-slate-950 lg:flex">
        {sidebar}
      </aside>
      <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-slate-200 bg-white/95 backdrop-blur lg:left-64">
        <div className="flex h-full items-center gap-3 px-4 sm:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open admin menu"
            className="rounded-lg p-2 text-slate-600 lg:hidden"
          >
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-violet-600">
              Administration
            </p>
            <h1 className="truncate text-base font-bold text-slate-950">{current}</h1>
          </div>
          <AdminNotificationBell />
          <div className="hidden items-center gap-2 border-l border-slate-200 pl-4 sm:flex">
            <Avatar src={user?.avatar} name={user?.name ?? "Admin"} size="sm" />
            <div className="max-w-32">
              <strong className="block truncate text-xs text-slate-900">{user?.name}</strong>
              <span className="flex items-center gap-1 text-[10px] text-slate-500">
                <ShieldCheck className="size-3" />
                Administrator
              </span>
            </div>
          </div>
        </div>
      </header>
      <main className="min-h-screen pt-16 lg:ml-64">
        <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="flex h-full w-72 flex-col bg-slate-950"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              aria-label="Close admin menu"
              onClick={() => setMobileOpen(false)}
              className="absolute left-72 top-4 ml-3 rounded-full bg-white/10 p-2 text-white"
            >
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}
    </div>
  );
}
