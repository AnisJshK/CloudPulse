import { LayoutDashboard, Server } from "lucide-react";
import { NavLink } from "react-router-dom";

const links = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/resources", label: "Resources", icon: Server },
];

export default function Sidebar() {
  return (
    <aside className="w-full shrink-0 border-b border-slate-200 bg-white px-4 py-3 md:min-h-[calc(100vh-68px)] md:w-60 md:border-b-0 md:border-r md:px-5 md:py-7">
      <p className="hidden px-3 pb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400 md:block">Workspace</p>
      <nav className="flex gap-2 md:flex-col">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-8 hidden rounded-2xl bg-indigo-50 p-4 md:block">
        <p className="text-sm font-semibold text-indigo-950">Simulation mode</p>
        <p className="mt-1 text-xs leading-5 text-indigo-800/75">Usage values are entered manually. No cloud accounts are connected.</p>
      </div>
    </aside>
  );
}
