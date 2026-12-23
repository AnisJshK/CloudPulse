import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import LoadingState from "./ui/LoadingState.jsx";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState label="Checking your session..." />;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
