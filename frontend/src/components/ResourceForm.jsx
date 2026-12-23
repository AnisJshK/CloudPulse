import { useState } from "react";
import { getErrorMessage } from "../api/client.js";
import api from "../api/client.js";

const emptyResource = {
  name: "",
  provider: "AWS",
  region: "",
  instanceType: "",
  status: "Running",
  cpuUsage: "",
  memoryUsage: "",
};

export default function ResourceForm({ resource, onClose, onSaved }) {
  const [form, setForm] = useState(resource
    ? { ...resource, cpuUsage: String(resource.cpuUsage), memoryUsage: String(resource.memoryUsage) }
    : emptyResource);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setError("");

    const cpuUsage = Number(form.cpuUsage);
    const memoryUsage = Number(form.memoryUsage);
    if (!form.name.trim() || form.name.trim().length < 2) {
      setError("Enter a resource name with at least 2 characters.");
      return;
    }
    if (form.cpuUsage === "" || form.memoryUsage === ""
      || [cpuUsage, memoryUsage].some((value) => !Number.isFinite(value) || value < 0 || value > 100)) {
      setError("CPU and memory must be numbers from 0 to 100.");
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim(), cpuUsage, memoryUsage };
      if (resource) await api.put(`/resources/${resource._id}`, payload);
      else await api.post("/resources", payload);
      onSaved();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-5" role="presentation">
      <section className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-8" role="dialog" aria-modal="true" aria-labelledby="resource-form-title">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 id="resource-form-title" className="text-xl font-bold text-ink">{resource ? "Edit resource" : "Add a resource"}</h2>
            <p className="mt-1 text-sm text-muted">Enter the instance details and latest usage.</p>
          </div>
          <button className="button-quiet" onClick={onClose} aria-label="Close form">✕</button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <label className="field-label">Resource name
            <input className="field-input" name="name" value={form.name} onChange={update} placeholder="payments-api" required />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field-label">Provider
              <select className="field-input" name="provider" value={form.provider} onChange={update}>
                <option>AWS</option><option>Azure</option><option>GCP</option>
              </select>
            </label>
            <label className="field-label">Status
              <select className="field-input" name="status" value={form.status} onChange={update}>
                <option>Running</option><option>Stopped</option><option>Error</option>
              </select>
            </label>
            <label className="field-label">Region
              <input className="field-input" name="region" value={form.region} onChange={update} placeholder="us-east-1" />
            </label>
            <label className="field-label">Instance type
              <input className="field-input" name="instanceType" value={form.instanceType} onChange={update} placeholder="t3.medium" />
            </label>
            <label className="field-label">CPU usage (%)
              <input className="field-input" name="cpuUsage" type="number" min="0" max="100" value={form.cpuUsage} onChange={update} required />
            </label>
            <label className="field-label">Memory usage (%)
              <input className="field-input" name="memoryUsage" type="number" min="0" max="100" value={form.memoryUsage} onChange={update} required />
            </label>
          </div>
          {error && <p className="message-error" role="alert">{error}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="button-secondary" onClick={onClose}>Cancel</button>
            <button className="button-primary" disabled={saving}>{saving ? "Saving..." : resource ? "Save changes" : "Add resource"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
