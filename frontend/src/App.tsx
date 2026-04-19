import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import NewOrder from "./pages/NewOrder";
import OrderDetail from "./pages/OrderDetail";
import Archive from "./pages/Archive";
import Customers from "./pages/Customers";
import CustomerDetail from "./pages/CustomerDetail";
import Agents from "./pages/Agents";
import Analytics from "./pages/Analytics";
import Broadcasts from "./pages/Broadcasts";
import Settings from "./pages/Settings";

export default function App() {
  const { user, login, logout, isAuthenticated } = useAuth();

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            isAuthenticated ? <Navigate to="/" replace /> : <Login onLogin={login} />
          }
        />
        <Route
          element={
            <ProtectedRoute isAuthenticated={isAuthenticated}>
              <Layout user={user!} onLogout={logout} />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<Dashboard />} />
          <Route path="/orders/new" element={<NewOrder />} />
          <Route path="/orders/:code" element={<OrderDetail />} />
          <Route path="/archive" element={<Archive />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/customers/:id" element={<CustomerDetail />} />
          <Route path="/agents" element={<Agents />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/broadcasts" element={<Broadcasts />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
