import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-5">
      <div className="text-center"><p className="text-sm font-bold uppercase tracking-[0.18em] text-brand">404 error</p><h1 className="mt-3 text-4xl font-bold tracking-tight text-ink">Page not found</h1><p className="mt-3 text-muted">The page you are looking for does not exist.</p><Link className="button-primary mt-7" to="/dashboard"><ArrowLeft size={16} /> Back to dashboard</Link></div>
    </main>
  );
}
