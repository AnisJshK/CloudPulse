import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw, Server } from "lucide-react";
import api, { getErrorMessage } from "../api/client.js";
import ResourceForm from "../components/ResourceForm.jsx";
import ResourceTable from "../components/ResourceTable.jsx";
import LoadingState from "../components/ui/LoadingState.jsx";

export default function Resources() {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [provider, setProvider] = useState("");
  const [status, setStatus] = useState("");

  const loadResources = useCallback(() => {
    setLoading(true);
    setError("");
    api.get("/resources", { params: { search: search || undefined, provider: provider || undefined, status: status || undefined } })
      .then(({ data }) => setResources(data.data.resources))
      .catch((requestError) => setError(getErrorMessage(requestError)))
      .finally(() => setLoading(false));
  }, [search, provider, status]);

  useEffect(() => {
    const timer = setTimeout(loadResources, 200);
    return () => clearTimeout(timer);
  }, [loadResources]);

  const saved = () => {
    setFormOpen(false);
    setEditing(null);
    setMessage(editing ? "Resource updated." : "Resource added.");
    loadResources();
  };

  const remove = async (resource) => {
    if (!window.confirm(`Delete "${resource.name}"? This cannot be undone.`)) return;
    setError("");
    setMessage("");
    try {
      await api.delete(`/resources/${resource._id}`);
      setMessage(`${resource.name} was deleted.`);
      loadResources();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Inventory</p><h1 className="page-title">Cloud resources</h1><p className="mt-2 text-sm text-muted">Track status and manually entered usage across providers.</p></div>
        <button className="button-primary" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus size={17} /> Add resource</button>
      </div>
      {message && <p className="message-success" role="status">{message}</p>}
      {error && <div className="flex flex-wrap items-center justify-between gap-3"><p className="message-error" role="alert">{error}</p><button className="button-quiet" onClick={loadResources}><RefreshCw size={15} /> Retry</button></div>}
      <div className="flex items-center gap-2 text-sm font-medium text-slate-500"><Server size={16} /> {resources.length} {resources.length === 1 ? "resource" : "resources"} shown</div>
      {loading ? <section className="panel"><LoadingState label="Loading resources..." /></section> :
        <ResourceTable resources={resources} search={search} setSearch={setSearch} provider={provider} setProvider={setProvider} status={status} setStatus={setStatus} onEdit={(resource) => { setEditing(resource); setFormOpen(true); }} onDelete={remove} />}
      {formOpen && <ResourceForm resource={editing} onClose={() => { setFormOpen(false); setEditing(null); }} onSaved={saved} />}
    </div>
  );
}
