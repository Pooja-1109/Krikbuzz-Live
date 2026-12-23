import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export function ProtectedRoute({ children, requiredRole = null }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center text-sm text-ink-secondary">
        Checking your session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-2">
        <h1 className="font-broadcast text-3xl font-extrabold text-green-deep uppercase">
          Access Restricted
        </h1>
        <p className="text-sm text-ink-secondary">
          You do not have permission to view this page.
        </p>
      </div>
    );
  }

  return children;
}
