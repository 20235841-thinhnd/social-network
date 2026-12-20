import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useUnreadNotificationCount } from '../../hooks/useSocialQueries';
import { NotificationBadge } from './NotificationBadge';
import { NotificationPopup } from './NotificationPopup';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { data } = useUnreadNotificationCount();
  const count = data?.count ?? 0;

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`Notifications${count ? `, ${count} unread` : ''}`}
        aria-expanded={open}
        onClick={() => setOpen(current => !current)}
        className={`relative rounded-xl p-2.5 transition ${
          open ? 'bg-violet-50 text-violet-700' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        <Bell className="size-5" />
        <NotificationBadge count={count} />
      </button>
      {open && <NotificationPopup onClose={() => setOpen(false)} />}
    </div>
  );
}
