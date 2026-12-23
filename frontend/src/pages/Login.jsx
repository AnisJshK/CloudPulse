import { useState } from "react";
import { ArrowRight, Cloud, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(form);
      navigate("/dashboard");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell eyebrow="Welcome back" title="Sign in to your workspace" description="Keep an eye on every simulated cloud resource in one place.">
      <form className="mt-8 space-y-5" onSubmit={submit}>
        <label className="field-label">Email address<input className="field-input mt-2" type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@company.com" /></label>
        <label className="field-label">Password
          <span className="relative mt-2 block"><input className="field-input pr-11" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Your password" /><button type="button" className="absolute inset-y-0 right-3 text-slate-400" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>
        </label>
        {error && <p className="message-error" role="alert">{error}</p>}
        <button className="button-primary w-full justify-center py-3" disabled={submitting}>{submitting ? "Signing in..." : "Sign in"} <ArrowRight size={17} /></button>
      </form>
      <p className="mt-7 text-center text-sm text-slate-500">New to CloudPulse? <Link to="/register" className="font-semibold text-brand hover:text-indigo-700">Create an account</Link></p>
    </AuthShell>
  );
}

export function AuthShell({ eyebrow, title, description, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <section className="w-full max-w-[440px] rounded-3xl border border-slate-200/80 bg-white p-7 shadow-panel sm:p-10">
        <Link to="/login" className="mb-9 inline-flex items-center gap-2 font-bold text-ink"><span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white"><Cloud size={19} /></span>CloudPulse <span className="-ml-2 font-medium text-muted">Lite</span></Link>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">{eyebrow}</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
        {children}
        <p className="mt-7 flex items-center justify-center gap-2 text-xs text-slate-400"><LockKeyhole size={13} /> Your account data stays private</p>
      </section>
    </main>
  );
}
