import { BellRing, LockKeyhole, Moon, Save, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, PageHeader } from '../components/ui';
import { useTheme } from '../../shared/theme/ThemeProvider';

function Toggle({
  enabled,
  setEnabled,
}: {
  enabled: boolean;
  setEnabled: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => setEnabled(!enabled)}
      className={`relative h-7 w-12 rounded-full transition ${enabled ? 'bg-violet-600' : 'bg-slate-300'}`}
    >
      <span
        className={`absolute top-1 size-5 rounded-full bg-white shadow transition ${enabled ? 'left-6' : 'left-1'}`}
      />
    </button>
  );
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [settings, setSettings] = useState({
    email: true,
    push: true,
    private: false,
  });
  const [saved, setSaved] = useState(false);
  const rows = [
    {
      key: 'email' as const,
      icon: BellRing,
      title: 'Email notifications',
      description: 'Receive a summary of activity in your inbox.',
    },
    {
      key: 'push' as const,
      icon: BellRing,
      title: 'Push notifications',
      description: 'Get real-time updates for comments and messages.',
    },
    {
      key: 'private' as const,
      icon: LockKeyhole,
      title: 'Private profile',
      description: 'Approve new followers before they see your posts.',
    },
    {
      key: 'dark' as const,
      icon: Moon,
      title: 'Dark mode',
      description: 'Switch between light and dark appearance on this device.',
    },
  ];
  return (
    <div className="mx-auto max-w-2xl pb-20 lg:pb-0">
      <PageHeader title="Settings" description="Manage privacy, notifications, and preferences." />
      <Card className="divide-y divide-slate-100">
        {rows.map(({ key, icon: Icon, title, description }) => (
          <div key={key} className="flex items-center gap-4 p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-600">
              <Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-slate-900">{title}</h2>
              <p className="mt-0.5 text-xs leading-5 text-slate-500">{description}</p>
            </div>
            <Toggle
              enabled={key === 'dark' ? theme === 'dark' : settings[key]}
              setEnabled={value => key === 'dark' ? setTheme(value ? 'dark' : 'light') : setSettings({ ...settings, [key]: value })}
            />
          </div>
        ))}
      </Card>
      <Card className="mt-5 flex items-start gap-3 border-emerald-200 bg-emerald-50 p-4">
        <ShieldCheck className="mt-0.5 size-5 text-emerald-600" />
        <div>
          <h2 className="text-sm font-bold text-emerald-900">Your data is protected</h2>
          <p className="mt-1 text-xs leading-5 text-emerald-700">
            JWT tokens are handled centrally and API requests are prepared for authenticated
            transport.
          </p>
        </div>
      </Card>
      {saved && (
        <p className="mt-4 text-sm font-medium text-emerald-600">
          Your preferences have been saved.
        </p>
      )}
      <Button
        className="mt-5"
        onClick={() => {
          setSaved(true);
          setTimeout(() => setSaved(false), 2500);
        }}
      >
        <Save className="size-4" />
        Save preferences
      </Button>
    </div>
  );
}
