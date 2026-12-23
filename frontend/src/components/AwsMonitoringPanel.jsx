import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Clock3,
  RefreshCw,
  Server,
} from "lucide-react";
import api, { getErrorMessage } from "../api/client.js";
import LoadingState from "./ui/LoadingState.jsx";
import { formatPercent } from "../utils/formatPercent.js";

const stateClass = {
  running: "status-running",
  stopped: "status-stopped",
  stopping: "status-stopped",
  pending: "status-stopped",
  terminated: "status-error",
};

const severityClass = {
  WARNING: "bg-amber-50 text-amber-700",
  CRITICAL: "bg-rose-50 text-rose-700",
};

const alertStatusClass = {
  ACTIVE: "bg-rose-50 text-rose-700",
  ACKNOWLEDGED: "bg-amber-50 text-amber-700",
  RESOLVED: "bg-emerald-50 text-emerald-700",
};

const displayDate = (value) => new Date(value).toLocaleString();

export default function AwsMonitoringPanel() {
  const [instances, setInstances] = useState([]);
  const [metrics, setMetrics] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [workingAlertId, setWorkingAlertId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");

    try {
      const [resourceResponse, metricResponse, alertResponse] = await Promise.all([
        api.get("/resources", { params: { provider: "AWS" } }),
        api.get("/metrics", { params: { limit: 500 } }),
        api.get("/alerts"),
      ]);
      const awsInstances = resourceResponse.data.data.resources
        .filter((resource) => resource.instanceId);

      setInstances(awsInstances);
      setMetrics(metricResponse.data.data.metrics);
      setAlerts(alertResponse.data.data.alerts);
      setSelectedId((current) =>
        awsInstances.some((instance) => instance.instanceId === current)
          ? current
          : awsInstances[0]?.instanceId || "");
      return true;
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      return false;
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedMetrics = useMemo(() =>
    metrics
      .filter((metric) => metric.instanceId === selectedId)
      .sort((left, right) => new Date(left.timestamp) - new Date(right.timestamp)),
  [metrics, selectedId]);

  const latestMetricTime = useMemo(() =>
    metrics.reduce((latest, metric) => {
      const time = new Date(metric.timestamp);
      return !latest || time > latest ? time : latest;
    }, null),
  [metrics]);

  const syncMonitoring = async () => {
    setSyncing(true);
    setError("");
    setMessage("");

    try {
      const syncResponse = await api.post("/aws/sync");
      const monitorResponse = await api.post("/monitoring/run");
      const readingsSaved = monitorResponse.data.data.readingsSaved;
      const loaded = await loadData(false);
      if (loaded) {
        setMessage(
          `EC2 inventory synced (${syncResponse.data.data.count} instances); ${readingsSaved} CPU readings collected.`,
        );
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSyncing(false);
    }
  };

  const updateAlert = async (alert, action) => {
    setWorkingAlertId(alert._id);
    setError("");
    setMessage("");
    try {
      await api.patch(`/alerts/${alert._id}/${action}`);
      const loaded = await loadData(false);
      if (loaded) {
        setMessage(action === "acknowledge" ? "Alert acknowledged." : "Alert resolved.");
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setWorkingAlertId("");
    }
  };

  if (loading) {
    return <section className="panel"><LoadingState label="Loading AWS monitoring..." /></section>;
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">AWS integration</p>
          <h2 className="section-title mt-1 text-xl">EC2 monitoring</h2>
          <p className="mt-1 text-sm text-muted">
            Instance state, real CloudWatch CPU readings, and alert history.
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
            <Clock3 size={13} />
            {latestMetricTime
              ? `Latest CPU reading: ${displayDate(latestMetricTime)}`
              : "No CloudWatch CPU readings yet"}
          </p>
        </div>
        <button className="button-primary" onClick={syncMonitoring} disabled={syncing}>
          <RefreshCw size={16} className={syncing ? "animate-spin" : ""} />
          {syncing ? "Syncing..." : "Sync EC2 & CPU"}
        </button>
      </div>

      {error && <p className="message-error" role="alert">{error}</p>}
      {message && <p className="message-success" role="status">{message}</p>}

      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <section className="panel p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="section-title">EC2 instances</h3>
              <p className="mt-1 text-sm text-muted">{instances.length} synced instances</p>
            </div>
            <Server className="text-brand" size={19} />
          </div>

          {!instances.length ? (
            <EmptyMessage>
              No synced EC2 instances yet. Use “Sync EC2 &amp; CPU” to discover instances in your configured AWS region.
            </EmptyMessage>
          ) : (
            <div className="space-y-3">
              {instances.map((instance) => {
                const latest = metrics.find((metric) => metric.instanceId === instance.instanceId);
                return (
                  <button
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      selectedId === instance.instanceId
                        ? "border-indigo-200 bg-indigo-50/50"
                        : "border-slate-100 hover:border-slate-200 hover:bg-slate-50"
                    }`}
                    key={instance._id}
                    onClick={() => setSelectedId(instance.instanceId)}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
                          <Server size={18} />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-ink">{instance.name}</span>
                          <span className="mt-1 block truncate text-xs text-muted">
                            {instance.instanceId} · {instance.instanceType} · {instance.availabilityZone || instance.region}
                          </span>
                        </span>
                      </div>
                      <span className={`status-pill ${stateClass[instance.instanceState] || "status-error"}`}>
                        {instance.instanceState || instance.status}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                      <span className="text-muted">
                        CPU utilization
                        <span className="ml-2 font-semibold text-ink">
                          {latest ? `${formatPercent(latest.cpuUsage)}%` : "No data"}
                        </span>
                      </span>
                      <span className="text-slate-400">
                        {latest ? displayDate(latest.timestamp) : "Waiting for CloudWatch data"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="panel p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="section-title">CPU history</h3>
              <p className="mt-1 text-sm text-muted">Five-minute CloudWatch averages</p>
            </div>
            <Activity className="text-brand" size={19} />
          </div>
          {instances.length > 1 && (
            <label className="field-label mb-3 block">
              Instance
              <select
                className="field-input"
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
              >
                {instances.map((instance) => (
                  <option value={instance.instanceId} key={instance.instanceId}>
                    {instance.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {selectedMetrics.length ? (
            <CpuHistoryChart metrics={selectedMetrics} />
          ) : (
            <EmptyMessage>
              No CPU history is available for this instance yet. Run a sync after CloudWatch publishes its first datapoint.
            </EmptyMessage>
          )}
        </section>
      </div>

      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="section-title">Alerts</h3>
            <p className="mt-1 text-sm text-muted">CPU thresholds, stopped instances, and monitoring failures</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
            <AlertTriangle size={13} /> {alerts.filter((alert) => alert.status !== "RESOLVED").length} active
          </span>
        </div>

        {!alerts.length ? (
          <div className="p-5 sm:p-6"><EmptyMessage>No alerts have been generated.</EmptyMessage></div>
        ) : (
          <div className="max-h-[440px] divide-y divide-slate-100 overflow-y-auto">
            {alerts.map((alert) => (
              <article className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6" key={alert._id}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`status-pill ${severityClass[alert.severity] || "status-stopped"}`}>
                      {alert.severity}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">{alert.type.replaceAll("_", " ")}</span>
                    <span className={`status-pill ${alertStatusClass[alert.status] || "status-stopped"}`}>
                      {alert.status}
                    </span>
                  </div>
                  <p className="mt-2 break-words text-sm text-slate-700">{alert.message}</p>
                  <p className="mt-1 text-xs text-muted">{alert.instanceId} · {displayDate(alert.createdAt)}</p>
                </div>
                {alert.status !== "RESOLVED" && (
                  <div className="flex shrink-0 gap-2">
                    {alert.status === "ACTIVE" && (
                      <button
                        className="button-secondary px-3 py-2 text-xs"
                        disabled={workingAlertId === alert._id}
                        onClick={() => updateAlert(alert, "acknowledge")}
                      >
                        <Check size={14} /> Acknowledge
                      </button>
                    )}
                    <button
                      className="button-quiet text-xs text-emerald-700"
                      disabled={workingAlertId === alert._id}
                      onClick={() => updateAlert(alert, "resolve")}
                    >
                      Resolve
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function EmptyMessage({ children }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm leading-6 text-muted">
      {children}
    </div>
  );
}

function CpuHistoryChart({ metrics }) {
  const width = 480;
  const height = 190;
  const left = 34;
  const right = 12;
  const top = 14;
  const bottom = 32;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const points = metrics.map((metric, index) => {
    const x = metrics.length === 1
      ? left + plotWidth / 2
      : left + (index / (metrics.length - 1)) * plotWidth;
    const value = Math.max(0, Math.min(100, metric.cpuUsage));
    return { x, y: top + (1 - value / 100) * plotHeight, value, metric };
  });
  const line = points.map((point) => `${point.x},${point.y}`).join(" ");
  const latest = metrics[metrics.length - 1];
  const first = metrics[0];

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <span className="text-2xl font-bold text-ink">{formatPercent(latest.cpuUsage)}%</span>
        <span className="text-xs text-muted">{metrics.length} readings</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={`CPU utilization history, newest reading ${formatPercent(latest.cpuUsage)} percent`}
      >
        {[0, 50, 100].map((value) => {
          const y = top + (1 - value / 100) * plotHeight;
          return (
            <g key={value}>
              <line x1={left} x2={width - right} y1={y} y2={y} stroke="#e8edf5" strokeDasharray="4 5" />
              <text x="0" y={y + 4} fill="#94a3b8" fontSize="11">{value}%</text>
            </g>
          );
        })}
        <polyline points={line} fill="none" stroke="#5146e5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {points.length === 1 && <circle cx={points[0].x} cy={points[0].y} r="5" fill="#5146e5" />}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-slate-400">
        <span>{displayDate(first.timestamp)}</span>
        <span>{displayDate(latest.timestamp)}</span>
      </div>
    </div>
  );
}
