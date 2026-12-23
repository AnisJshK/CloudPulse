import { Cloud, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch {
      // Keep the user on the current page if the session cannot be cleared.
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-4 sm:px-7">
        <a href="/dashboard" className="flex items-center gap-2.5 font-bold tracking-tight text-ink">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white">
            <Cloud size={20} />
          </span>
          <span className="text-lg">CloudPulse <span className="font-medium text-muted">Lite</span></span>
        </a>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm font-medium text-slate-600 sm:block">{user?.name}</span>
          <button onClick={handleLogout} className="button-quiet" aria-label="Log out">
            <LogOut size={17} />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
