import { Activity, FileWarning, Newspaper, ShieldCheck, UsersRound } from "lucide-react";
import { Card, LoadingState, PageHeader } from "../components/ui";
import { useAdminStats } from "../hooks/useSocialQueries";

export function AdminPage() {
  const { data, isLoading, isError } = useAdminStats();
  if (isLoading) return <LoadingState label="Loading admin overview…" />;
  if (isError)
    return (
      <Card className="p-8 text-center">
        <p className="font-bold text-slate-900">Admin overview unavailable</p>
        <p className="mt-1 text-sm text-slate-500">The dashboard API could not be reached.</p>
      </Card>
    );
  const cards = [
    {
      label: "Total users",
      value: data?.users ?? 0,
      icon: UsersRound,
      color: "bg-violet-50 text-violet-600",
    },
    {
      label: "Published posts",
      value: data?.posts ?? 0,
      icon: Newspaper,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Open reports",
      value: data?.reports ?? 0,
      icon: FileWarning,
      color: "bg-amber-50 text-amber-600",
    },
    {
      label: "Active today",
      value: data?.activeToday ?? 0,
      icon: Activity,
      color: "bg-emerald-50 text-emerald-600",
    },
  ];
  return (
    <div className="pb-20 lg:pb-0">
      <PageHeader
        title="Admin dashboard"
        description="A high-level view of community health and moderation."
        action={
          <span className="flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700">
            <ShieldCheck className="size-4" />
            Administrator
          </span>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="p-5">
            <span className={`grid size-10 place-items-center rounded-xl ${color}`}>
              <Icon className="size-5" />
            </span>
            <strong className="mt-5 block text-3xl tracking-tight text-slate-950">
              {value.toLocaleString()}
            </strong>
            <span className="mt-1 block text-sm text-slate-500">{label}</span>
          </Card>
        ))}
      </div>
      <Card className="mt-6 p-6">
        <h2 className="font-bold text-slate-900">Moderation center</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          User management, post review, and report detail endpoints are mapped for backend
          integration. The mock dashboard currently provides aggregate monitoring.
        </p>
      </Card>
    </div>
  );
}
