import { Outlet } from "react-router-dom";
import Navbar from "../Navbar.jsx";
import Sidebar from "../Sidebar.jsx";

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <div className="mx-auto flex max-w-[1440px] flex-col md:flex-row">
        <Sidebar />
        <main className="min-w-0 flex-1 px-4 py-7 sm:px-7 lg:px-10 lg:py-9"><Outlet /></main>
      </div>
    </div>
  );
}
