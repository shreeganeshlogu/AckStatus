import { Link, Outlet, useNavigate, useLocation } from "react-router-dom";
import type { UserInfo } from "../types";

interface LayoutProps {
  user: UserInfo;
  onLogout: () => void;
}

export default function Layout({ user, onLogout }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    onLogout();
    navigate("/login");
  };

  const navLink = (to: string, label: string) => {
    const isActive = location.pathname === to || (to === "/" && location.pathname === "/");
    return (
      <Link
        to={to}
        style={{
          color: isActive ? "#fff" : "rgba(255,255,255,0.65)",
          textDecoration: "none",
          fontSize: "14px",
          fontWeight: isActive ? "600" : "400",
          padding: "6px 0",
          borderBottom: isActive ? "2px solid #fff" : "2px solid transparent",
          transition: "all 0.15s",
        }}
      >
        {label}
      </Link>
    );
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <nav
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "0 24px",
          height: "56px",
          background: "linear-gradient(135deg, #16213e 0%, #1a1a2e 100%)",
          color: "#fff",
          boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
        }}
      >
        <div style={{ display: "flex", gap: "28px", alignItems: "center" }}>
          <Link to="/" style={{ color: "#fff", textDecoration: "none", fontWeight: "700", fontSize: "17px", letterSpacing: "-0.3px" }}>
            AckStatus
          </Link>
          {navLink("/", "Dashboard")}
          {navLink("/orders/new", "New Order")}
          {navLink("/archive", "Archive")}
          {user.role === "owner" && navLink("/settings", "Settings")}
        </div>
        <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
          <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px" }}>
            {user.username}
          </span>
          <button
            onClick={handleLogout}
            style={{
              background: "rgba(255,255,255,0.1)",
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.2)",
              padding: "5px 14px",
              borderRadius: "5px",
              cursor: "pointer",
              fontSize: "13px",
            }}
          >
            Logout
          </button>
        </div>
      </nav>
      <main style={{ flex: 1, padding: "24px", maxWidth: "1200px", width: "100%", margin: "0 auto" }}>
        <Outlet />
      </main>
    </div>
  );
}
