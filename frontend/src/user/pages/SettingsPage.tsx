import { BellRing, LockKeyhole, Moon, Save, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Card, ErrorNotice, LoadingState, PageHeader } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useUpdateUserSettings, useUserSettings } from '../hooks/useSocialQueries';
import { getErrorMessage } from '../services/api/apiClient';

function Toggle({
  enabled,
  setEnabled,
  label,
}: {
  enabled: boolean;
  setEnabled: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      onClick={() => setEnabled(!enabled)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${enabled ? 'bg-violet-600' : 'bg-slate-300'}`}
    >
      <span
        className={`absolute top-1 size-5 rounded-full bg-white shadow transition ${enabled ? 'left-6' : 'left-1'}`}
      />
    </button>
  );
}

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const { isDark, setTheme } = useTheme();
  const settingsQuery = useUserSettings();
  const updateSettings = useUpdateUserSettings(updatedUser => {
    setUser(updatedUser);
  });

  const [settings, setSettings] = useState({
    email: true,
    push: true,
    private: Boolean(user?.isPrivate),
    dark: isDark,
  });
  const [initialized, setInitialized] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!settingsQuery.data || initialized) return;
    setSettings({
      email: settingsQuery.data.emailNotifications,
      push: settingsQuery.data.pushNotifications,
      private: settingsQuery.data.isPrivate,
      dark: settingsQuery.data.darkMode || isDark,
    });
    if (settingsQuery.data.darkMode && !isDark) {
      setTheme('dark');
    }
    setInitialized(true);
  }, [settingsQuery.data, initialized, isDark, setTheme]);

  useEffect(() => {
    setSettings(current => (current.dark === isDark ? current : { ...current, dark: isDark }));
  }, [isDark]);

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
      description: 'Switch between light and dark appearance across Circlo.',
    },
  ];

  const handleToggle = (key: 'email' | 'push' | 'private' | 'dark', value: boolean) => {
    setSaved(false);
    setSettings(current => ({ ...current, [key]: value }));
    if (key === 'dark') {
      setTheme(value ? 'dark' : 'light');
    }
  };

  const handleSave = async () => {
    setSaved(false);
    await updateSettings.mutateAsync({
      emailNotifications: settings.email,
      pushNotifications: settings.push,
      isPrivate: settings.private,
      darkMode: settings.dark,
    });
    setTheme(settings.dark ? 'dark' : 'light');
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="mx-auto max-w-2xl pb-20 lg:pb-0">
      <PageHeader title="Settings" description="Manage privacy, notifications, and preferences." />
      {settingsQuery.isLoading && !initialized ? (
        <LoadingState label="Loading settings…" />
      ) : (
        <>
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
                  label={title}
                  enabled={settings[key]}
                  setEnabled={value => handleToggle(key, value)}
                />
              </div>
            ))}
          </Card>
          <Card className="mt-5 flex items-start gap-3 border-emerald-200 bg-emerald-50 p-4">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <div>
              <h2 className="text-sm font-bold text-emerald-900">Your data is protected</h2>
              <p className="mt-1 text-xs leading-5 text-emerald-700">
                Privacy preferences and session tokens are synchronized securely with your account.
              </p>
            </div>
          </Card>
          {updateSettings.isError && (
            <ErrorNotice
              className="mt-4"
              message={getErrorMessage(
                updateSettings.error,
                'Could not save your preferences. Please try again.'
              )}
            />
          )}
          {saved && (
            <p className="mt-4 text-sm font-medium text-emerald-600">
              Your preferences have been saved.
            </p>
          )}
          <Button
            className="mt-5"
            loading={updateSettings.isPending}
            onClick={() => void handleSave()}
          >
            <Save className="size-4" />
            Save preferences
          </Button>
        </>
      )}
    </div>
  );
}
