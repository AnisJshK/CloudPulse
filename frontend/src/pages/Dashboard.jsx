import { useEffect, useState } from "react";
import { Activity, AlertTriangle, ArrowRight, Cpu, Database, RefreshCw, Server } from "lucide-react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../api/client.js";
import LoadingState from "../components/ui/LoadingState.jsx";
import { formatPercent } from "../utils/formatPercent.js";
import AwsMonitoringPanel from "../components/AwsMonitoringPanel.jsx";

const cards = [
  { key: "total", label: "Total resources", icon: Server, color: "bg-indigo-50 text-indigo-600" },
  { key: "Running", label: "Running", icon: Activity, color: "bg-emerald-50 text-emerald-600" },
  { key: "Stopped", label: "Stopped", icon: Database, color: "bg-slate-100 text-slate-600" },
  { key: "Error", label: "In error", icon: AlertTriangle, color: "bg-rose-50 text-rose-600" },
];

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = () => {
    setLoading(true);
    setError("");
    api.get("/dashboard/stats")
      .then(({ data }) => setStats(data.data))
      .catch((requestError) => setError(getErrorMessage(requestError)))
      .finally(() => setLoading(false));
  };

  useEffect(loadStats, []);

  if (loading) return <LoadingState label="Loading your dashboard..." />;
  if (error) return <section className="panel p-8 text-center"><p className="message-error mx-auto max-w-lg">{error}</p><button className="button-primary mt-5" onClick={loadStats}><RefreshCw size={16} /> Try again</button></section>;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Workspace overview</p><h1 className="page-title">Cloud dashboard</h1><p className="mt-2 text-sm text-muted">A snapshot of your synced EC2 and manually tracked resources.</p></div>
        <button className="button-secondary" onClick={loadStats}><RefreshCw size={16} /> Refresh</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ key, label, icon: Icon, color }) => (
          <article key={key} className="panel flex items-center gap-4 p-5">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${color}`}><Icon size={21} /></span>
            <div><p className="text-sm font-medium text-muted">{label}</p><p className="mt-1 text-2xl font-bold tracking-tight text-ink">{key === "total" ? stats.total : stats.counts[key]}</p></div>
          </article>
        ))}
      </div>
      <AwsMonitoringPanel />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section className="panel p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between"><div><h2 className="section-title">Average utilization</h2><p className="mt-1 text-sm text-muted">Across all your resources</p></div><Cpu className="text-brand" size={20} /></div>
          <UsageBar label="CPU" value={stats.averageCpu} />
          <UsageBar label="Memory" value={stats.averageMemory} />
          {!stats.total && <p className="mt-5 text-sm text-muted">Add resources to see average usage.</p>}
        </section>
        <section className="panel p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between"><div><h2 className="section-title">Needs attention</h2><p className="mt-1 text-sm text-muted">Resources matching your alert rules</p></div><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">{stats.needsAttention.length}</span></div>
          {!stats.needsAttention.length ? <div className="rounded-2xl bg-emerald-50 px-4 py-5 text-sm font-medium text-emerald-800">Everything looks good. No resources need attention.</div> :
            <div className="space-y-3">{stats.needsAttention.slice(0, 4).map((resource) => <div key={resource._id} className="rounded-2xl border border-slate-100 p-3.5"><div className="flex items-center justify-between gap-3"><p className="truncate text-sm font-semibold text-ink">{resource.name}</p><span className={`status-pill ${resource.status === "Error" ? "status-error" : "status-running"}`}>{resource.status}</span></div><p className="mt-1.5 text-xs leading-5 text-muted">{resource.reasons.join(" · ")}</p></div>)}</div>}
          <Link className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-indigo-700" to="/resources">View resources <ArrowRight size={15} /></Link>
        </section>
      </div>
      <p className="text-center text-xs text-slate-400">EC2 status and CPU metrics sync from AWS · Other usage values are manual</p>
    </div>
  );
}

function UsageBar({ label, value }) {
  const hasValue = Number.isFinite(value);
  return (
    <div className="mt-5">
      <div className="mb-2 flex justify-between text-sm"><span className="font-medium text-slate-600">{label}</span><span className="font-bold text-ink">{hasValue ? `${formatPercent(value)}%` : "—"}</span></div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-brand to-indigo-400 transition-all" style={{ width: `${hasValue ? value : 0}%` }} /></div>
    </div>
  );
}
