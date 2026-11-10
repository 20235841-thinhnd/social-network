import { CheckCircle2, Search, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Card, EmptyState, Input, LoadingState, PageHeader } from "../components/ui";
import {
  useAdminResource,
  useAdminResourceAction,
  useAdminSettings,
  useUpdateAdminSettings,
} from "../hooks/useSocialQueries";
import type { AdminSettings } from "../types";

type AdminResource = "users" | "posts" | "comments" | "reports";

const resourceCopy: Record<AdminResource, { title: string; description: string; empty: string }> = {
  users: {
    title: "User management",
    description: "Review account status and community access.",
    empty: "No users match this search.",
  },
  posts: {
    title: "Post management",
    description: "Review published content and moderation status.",
    empty: "No posts match this search.",
  },
  comments: {
    title: "Comment management",
    description: "Monitor conversation quality and comment visibility.",
    empty: "No comments match this search.",
  },
  reports: {
    title: "Report management",
    description: "Triage and resolve reports submitted by the community.",
    empty: "No reports match this search.",
  },
};

const nextStatus: Record<AdminResource, string> = {
  users: "Suspended",
  posts: "Hidden",
  comments: "Hidden",
  reports: "Resolved",
};

export function AdminManagementPage({ resource }: { resource: AdminResource }) {
  const copy = resourceCopy[resource];
  const query = useAdminResource(resource);
  const action = useAdminResourceAction();
  const [search, setSearch] = useState("");
  const records =
    query.data?.filter((record) =>
      `${record.primary} ${record.secondary} ${record.status}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ) ?? [];

  return (
    <div>
      <PageHeader title={copy.title} description={copy.description} />
      <Card className="mb-5 p-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3.5 top-3.5 size-4 text-slate-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={`Search ${resource}`}
            className="pl-10"
          />
        </div>
      </Card>
      {query.isLoading && <LoadingState label={`Loading ${resource}…`} />}
      {query.isError && (
        <EmptyState
          icon={<ShieldAlert />}
          title={`Couldn’t load ${resource}`}
          description="The administration API is currently unavailable."
        />
      )}
      {!query.isLoading && !query.isError && !records.length && (
        <EmptyState icon={<Search />} title="No results" description={copy.empty} />
      )}
      {records.length > 0 && (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[1fr_1.4fr_130px_140px] gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 md:grid">
            <span>Record</span>
            <span>Details</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>
          <div className="divide-y divide-slate-100">
            {records.map((record) => (
              <div
                key={record.id}
                className="grid gap-3 p-5 md:grid-cols-[1fr_1.4fr_130px_140px] md:items-center md:gap-4"
              >
                <div>
                  <strong className="block text-sm text-slate-900">{record.primary}</strong>
                  <span className="text-xs text-slate-400">
                    {new Date(record.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="line-clamp-2 text-sm text-slate-500">{record.secondary}</p>
                <span className="w-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                  {record.status}
                </span>
                <Button
                  variant={record.status === nextStatus[resource] ? "secondary" : "ghost"}
                  className="md:justify-self-end"
                  disabled={record.status === nextStatus[resource]}
                  loading={action.isPending && action.variables?.id === record.id}
                  onClick={() =>
                    action.mutate({ resource, id: record.id, status: nextStatus[resource] })
                  }
                >
                  {record.status === nextStatus[resource] ? (
                    <CheckCircle2 className="size-4" />
                  ) : null}
                  {record.status === nextStatus[resource] ? "Updated" : nextStatus[resource]}
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function Toggle({ enabled, onChange }: { enabled: boolean; onChange: (enabled: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      className={`relative h-7 w-12 rounded-full transition ${enabled ? "bg-violet-600" : "bg-slate-300"}`}
    >
      <span
        className={`absolute top-1 size-5 rounded-full bg-white shadow transition ${
          enabled ? "left-6" : "left-1"
        }`}
      />
    </button>
  );
}

export function AdminSettingsPage() {
  const query = useAdminSettings();
  const update = useUpdateAdminSettings();
  const [form, setForm] = useState<AdminSettings | null>(null);
  useEffect(() => {
    if (query.data) setForm(query.data);
  }, [query.data]);
  if (query.isError)
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Admin settings unavailable"
        description="The settings API could not be reached."
      />
    );
  if (query.isLoading || !form) return <LoadingState label="Loading admin settings…" />;

  const rows: Array<{
    key: keyof AdminSettings;
    title: string;
    description: string;
  }> = [
    {
      key: "requireReportReview",
      title: "Require report review",
      description: "Keep reports open until an administrator explicitly resolves them.",
    },
    {
      key: "suspiciousActivityAlerts",
      title: "Suspicious activity alerts",
      description: "Notify administrators about unusual account behavior.",
    },
    {
      key: "maintenanceMode",
      title: "Maintenance mode",
      description: "Prepare the user application for scheduled maintenance.",
    },
  ];

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Admin settings"
        description="Configure moderation and operational safeguards."
      />
      <Card className="divide-y divide-slate-100">
        {rows.map((row) => (
          <div key={row.key} className="flex items-center gap-5 p-5">
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-slate-900">{row.title}</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">{row.description}</p>
            </div>
            <Toggle
              enabled={form[row.key]}
              onChange={(enabled) => setForm({ ...form, [row.key]: enabled })}
            />
          </div>
        ))}
      </Card>
      <Button className="mt-5" loading={update.isPending} onClick={() => update.mutate(form)}>
        Save admin settings
      </Button>
    </div>
  );
}
