import { Pencil, Search, Server, Trash2 } from "lucide-react";
import { formatPercent } from "../utils/formatPercent.js";

const statusClass = {
  Running: "status-running",
  Stopped: "status-stopped",
  Error: "status-error",
};

export default function ResourceTable({ resources, search, setSearch, provider, setProvider, status, setStatus, onEdit, onDelete }) {
  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:p-5">
        <label className="relative min-w-0 flex-1">
          <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="field-input pl-10" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search resources..." aria-label="Search resources" />
        </label>
        <select className="field-input sm:w-36" value={provider} onChange={(event) => setProvider(event.target.value)} aria-label="Filter by provider">
          <option value="">All providers</option><option>AWS</option><option>Azure</option><option>GCP</option>
        </select>
        <select className="field-input sm:w-36" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option><option>Running</option><option>Stopped</option><option>Error</option>
        </select>
      </div>
      {!resources.length ? (
        <div className="grid min-h-64 place-items-center px-6 py-12 text-center">
          <div><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><Server size={22} /></span>
            <h3 className="mt-4 font-semibold text-ink">No resources found</h3>
            <p className="mt-1 text-sm text-muted">Try another search or add your first resource.</p></div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[790px] text-left text-sm">
            <thead className="bg-slate-50/80 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-5 py-3.5 font-semibold">Resource</th><th className="px-4 py-3.5 font-semibold">Provider</th><th className="px-4 py-3.5 font-semibold">Status</th><th className="px-4 py-3.5 font-semibold">CPU</th><th className="px-4 py-3.5 font-semibold">Memory</th><th className="px-4 py-3.5 text-right font-semibold">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {resources.map((resource) => (
                <tr key={resource._id} className="transition hover:bg-slate-50/60">
                  <td className="px-5 py-4"><p className="font-semibold text-ink">{resource.name}{resource.instanceId && <span className="ml-2 align-middle text-[10px] font-semibold uppercase tracking-wide text-indigo-600">AWS synced · read-only</span>}</p><p className="mt-1 text-xs text-muted">{resource.region || "Region not set"} · {resource.instanceType || "Type not set"}</p></td>
                  <td className="px-4 py-4 font-medium text-slate-600">{resource.provider}</td>
                  <td className="px-4 py-4"><span className={`status-pill ${statusClass[resource.status]}`}>{resource.status}</span></td>
                  <td className="px-4 py-4 font-medium text-slate-700">{formatPercent(resource.cpuUsage)}%</td>
                  <td className="px-4 py-4 font-medium text-slate-700">{Number.isFinite(resource.memoryUsage) ? `${formatPercent(resource.memoryUsage)}%` : "—"}</td>
                  <td className="px-4 py-4">{!resource.instanceId && <div className="flex justify-end gap-1">
                    <button className="icon-button" onClick={() => onEdit(resource)} aria-label={`Edit ${resource.name}`}><Pencil size={16} /></button>
                    <button className="icon-button text-rose-500 hover:bg-rose-50" onClick={() => onDelete(resource)} aria-label={`Delete ${resource.name}`}><Trash2 size={16} /></button>
                  </div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
