import { AlertTriangle, Bell, CheckCheck, LoaderCircle, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  useAdminAlertActions,
  useAdminAlerts,
  useAdminAlertUnreadCount,
} from "../../hooks/useSocialQueries";
import type { AdminAlert } from "../../types";
import { relativeNotificationTime } from "../notifications/NotificationItem";
import { NotificationBadge } from "../notifications/NotificationBadge";
import { Button } from "../ui";

export function AdminNotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data: countData } = useAdminAlertUnreadCount();
  const alerts = useAdminAlerts();
  const actions = useAdminAlertActions();
  const navigate = useNavigate();
  const count = countData?.count ?? 0;

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const select = async (alert: AdminAlert) => {
    if (!alert.read) await actions.read.mutateAsync(alert.id);
    setOpen(false);
    navigate(alert.targetUrl);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Admin alerts${count ? `, ${count} unread` : ""}`}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`relative rounded-xl p-2.5 ${
          open ? "bg-slate-800 text-white" : "text-slate-500 hover:bg-slate-100"
        }`}
      >
        <Bell className="size-5" />
        <NotificationBadge count={count} />
      </button>
      {open && (
        <section className="fixed inset-x-3 top-[4.5rem] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[390px]">
          <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
            <div>
              <h2 className="font-bold text-slate-950">Admin alerts</h2>
              <p className="text-xs text-slate-500">Moderation and security only</p>
            </div>
            {count > 0 && (
              <Button
                variant="ghost"
                className="min-h-8 px-2 text-xs"
                loading={actions.readAll.isPending}
                onClick={() => actions.readAll.mutate()}
              >
                <CheckCheck className="size-4" />
                Mark all read
              </Button>
            )}
          </header>
          <div className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
            {alerts.isLoading && (
              <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-slate-500">
                <LoaderCircle className="size-5 animate-spin" />
                Loading alerts…
              </div>
            )}
            {alerts.isError && (
              <div className="p-8 text-center text-sm text-rose-600">
                Admin alerts are unavailable.
              </div>
            )}
            {!alerts.isLoading && !alerts.isError && !alerts.data?.data.length && (
              <div className="p-8 text-center">
                <ShieldAlert className="mx-auto size-7 text-slate-400" />
                <p className="mt-2 text-sm font-bold">No admin alerts</p>
              </div>
            )}
            {alerts.data?.data.map((alert) => (
              <button
                key={alert.id}
                onClick={() => select(alert)}
                className={`flex w-full gap-3 p-4 text-left hover:bg-slate-50 ${
                  alert.read ? "" : "bg-amber-50/70"
                }`}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
                  <AlertTriangle className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-sm text-slate-900">{alert.title}</strong>
                  <span className="mt-0.5 block text-xs leading-5 text-slate-500">
                    {alert.message}
                  </span>
                  <span className="mt-1 block text-[11px] font-semibold text-amber-700">
                    {relativeNotificationTime(alert.createdAt)}
                  </span>
                </span>
                {!alert.read && <span className="mt-2 size-2 rounded-full bg-amber-500" />}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
