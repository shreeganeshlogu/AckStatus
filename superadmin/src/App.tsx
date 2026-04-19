import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Shops from "./pages/Shops";
import ShopDetail from "./pages/ShopDetail";

const globalStyles: React.CSSProperties = {
  margin: 0,
  padding: 0,
  minHeight: "100vh",
  backgroundColor: "#0f1a2e",
  color: "#e0e0e0",
  fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
};

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem("superadmin_token");
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <div style={globalStyles}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Shops />
            </ProtectedRoute>
          }
        />
        <Route
          path="/shops/:id"
          element={
            <ProtectedRoute>
              <ShopDetail />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
