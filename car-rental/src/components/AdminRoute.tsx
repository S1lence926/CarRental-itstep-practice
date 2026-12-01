import { Navigate, Outlet } from "react-router";
import { useAuthStore } from "../stores/authStore";
import ProtectedRoute from "./ProtectedRoute";

export default function AdminRoute() {
  const user = useAuthStore((state) => state.user);
  if (!user) return <ProtectedRoute />;
  if (user.role !== "admin") return <Navigate to="/my-bookings" replace />;
  return <Outlet />;
}
