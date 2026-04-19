import { useState, useEffect, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import client from "../api/client";

interface Shop {
  id: number;
  name: string;
  plan: string;
  agent_count: number;
  order_count: number;
  is_active: boolean;
}

const headerStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "20px 32px",
  backgroundColor: "#16213e",
  borderBottom: "1px solid #2a3a5c",
};

const headerTitle: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 700,
  color: "#ffffff",
};

const logoutBtn: React.CSSProperties = {
  padding: "8px 16px",
  borderRadius: 6,
  border: "1px solid #2a3a5c",
  backgroundColor: "transparent",
  color: "#8892b0",
  fontSize: 13,
  cursor: "pointer",
};

const contentStyle: React.CSSProperties = {
  padding: "24px 32px",
  maxWidth: 1100,
  margin: "0 auto",
};

const topBarStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: 24,
};

const createBtnStyle: React.CSSProperties = {
  padding: "10px 20px",
  borderRadius: 6,
  border: "none",
  backgroundColor: "#1a73e8",
  color: "#ffffff",
  fontSize: 14,
  fontWeight: 600,
  cursor: "pointer",
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  backgroundColor: "#16213e",
  borderRadius: 8,
  overflow: "hidden",
};

const thStyle: React.CSSProperties = {
  textAlign: "left",
  padding: "14px 16px",
  fontSize: 12,
  fontWeight: 600,
  color: "#8892b0",
  textTransform: "uppercase",
  letterSpacing: 0.5,
  borderBottom: "1px solid #2a3a5c",
};

const tdStyle: React.CSSProperties = {
  padding: "14px 16px",
  fontSize: 14,
  borderBottom: "1px solid #1a2744",
  color: "#e0e0e0",
};

const badgeActive: React.CSSProperties = {
  display: "inline-block",
  padding: "3px 10px",
  borderRadius: 12,
  fontSize: 12,
  fontWeight: 600,
  backgroundColor: "rgba(46, 213, 115, 0.15)",
  color: "#2ed573",
};

const badgeInactive: React.CSSProperties = {
  display: "inline-block",
  padding: "3px 10px",
  borderRadius: 12,
  fontSize: 12,
  fontWeight: 600,
  backgroundColor: "rgba(255, 107, 107, 0.15)",
  color: "#ff6b6b",
};

const planBadge: React.CSSProperties = {
  display: "inline-block",
  padding: "3px 10px",
  borderRadius: 12,
  fontSize: 12,
  fontWeight: 600,
  backgroundColor: "rgba(26, 115, 232, 0.15)",
  color: "#5b9af5",
};

const rowClickable: React.CSSProperties = {
  cursor: "pointer",
};

// Modal styles
const overlayStyle: React.CSSProperties = {
  position: "fixed",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: "rgba(0,0,0,0.6)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 1000,
};

const modalStyle: React.CSSProperties = {
  backgroundColor: "#16213e",
  borderRadius: 12,
  padding: 32,
  width: 440,
  maxHeight: "90vh",
  overflowY: "auto",
  boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
};

const modalTitle: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 700,
  color: "#ffffff",
  marginBottom: 24,
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 13,
  color: "#8892b0",
  marginBottom: 6,
  fontWeight: 500,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 6,
  border: "1px solid #2a3a5c",
  backgroundColor: "#0f1a2e",
  color: "#e0e0e0",
  fontSize: 14,
  outline: "none",
  boxSizing: "border-box",
  marginBottom: 16,
};

const selectStyle: React.CSSProperties = {
  ...inputStyle,
  appearance: "auto" as any,
};

const modalBtnRow: React.CSSProperties = {
  display: "flex",
  justifyContent: "flex-end",
  gap: 12,
  marginTop: 8,
};

const cancelBtnStyle: React.CSSProperties = {
  padding: "10px 20px",
  borderRadius: 6,
  border: "1px solid #2a3a5c",
  backgroundColor: "transparent",
  color: "#8892b0",
  fontSize: 14,
  cursor: "pointer",
};

const submitBtnStyle: React.CSSProperties = {
  padding: "10px 20px",
  borderRadius: 6,
  border: "none",
  backgroundColor: "#1a73e8",
  color: "#ffffff",
  fontSize: 14,
  fontWeight: 600,
  cursor: "pointer",
};

const errorStyle: React.CSSProperties = {
  color: "#ff6b6b",
  fontSize: 13,
  marginBottom: 12,
};

export default function Shops() {
  const navigate = useNavigate();
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Create shop form state
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formOwnerUsername, setFormOwnerUsername] = useState("");
  const [formOwnerPassword, setFormOwnerPassword] = useState("");
  const [formPlan, setFormPlan] = useState("basic");

  const fetchShops = async () => {
    try {
      const res = await client.get("/superadmin/shops");
      setShops(res.data);
    } catch {
      // handled by interceptor
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShops();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("superadmin_token");
    navigate("/login", { replace: true });
  };

  const openModal = () => {
    setFormName("");
    setFormPhone("");
    setFormAddress("");
    setFormOwnerUsername("");
    setFormOwnerPassword("");
    setFormPlan("basic");
    setFormError("");
    setShowModal(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      await client.post("/superadmin/shops", {
        name: formName,
        phone: formPhone,
        address: formAddress,
        owner_username: formOwnerUsername,
        owner_password: formOwnerPassword,
        plan: formPlan,
      });
      setShowModal(false);
      fetchShops();
    } catch (err: any) {
      setFormError(err.response?.data?.detail || "Failed to create shop");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div style={headerStyle}>
        <div style={headerTitle}>AckStatus Super Admin</div>
        <button style={logoutBtn} onClick={handleLogout}>
          Logout
        </button>
      </div>
      <div style={contentStyle}>
        <div style={topBarStyle}>
          <div style={{ fontSize: 16, color: "#8892b0" }}>
            {loading ? "Loading..." : `${shops.length} shop${shops.length !== 1 ? "s" : ""}`}
          </div>
          <button style={createBtnStyle} onClick={openModal}>
            Create Shop
          </button>
        </div>

        {!loading && shops.length === 0 && (
          <div style={{ textAlign: "center", color: "#8892b0", padding: 48 }}>
            No shops found. Create your first shop to get started.
          </div>
        )}

        {shops.length > 0 && (
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>Name</th>
                <th style={thStyle}>Plan</th>
                <th style={thStyle}>Agents</th>
                <th style={thStyle}>Orders</th>
                <th style={thStyle}>Status</th>
              </tr>
            </thead>
            <tbody>
              {shops.map((shop) => (
                <tr
                  key={shop.id}
                  style={rowClickable}
                  onClick={() => navigate(`/shops/${shop.id}`)}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.backgroundColor = "#1a2744";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.backgroundColor = "";
                  }}
                >
                  <td style={{ ...tdStyle, fontWeight: 600, color: "#ffffff" }}>{shop.name}</td>
                  <td style={tdStyle}>
                    <span style={planBadge}>{shop.plan}</span>
                  </td>
                  <td style={tdStyle}>{shop.agent_count}</td>
                  <td style={tdStyle}>{shop.order_count}</td>
                  <td style={tdStyle}>
                    <span style={shop.is_active ? badgeActive : badgeInactive}>
                      {shop.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div style={overlayStyle} onClick={() => setShowModal(false)}>
          <form
            style={modalStyle}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
          >
            <div style={modalTitle}>Create New Shop</div>
            {formError && <div style={errorStyle}>{formError}</div>}

            <label style={labelStyle}>Shop Name</label>
            <input
              style={inputStyle}
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              required
              autoFocus
            />

            <label style={labelStyle}>Phone</label>
            <input
              style={inputStyle}
              type="text"
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              required
            />

            <label style={labelStyle}>Address</label>
            <input
              style={inputStyle}
              type="text"
              value={formAddress}
              onChange={(e) => setFormAddress(e.target.value)}
              required
            />

            <label style={labelStyle}>Owner Username</label>
            <input
              style={inputStyle}
              type="text"
              value={formOwnerUsername}
              onChange={(e) => setFormOwnerUsername(e.target.value)}
              required
            />

            <label style={labelStyle}>Owner Password</label>
            <input
              style={inputStyle}
              type="password"
              value={formOwnerPassword}
              onChange={(e) => setFormOwnerPassword(e.target.value)}
              required
            />

            <label style={labelStyle}>Plan</label>
            <select
              style={selectStyle}
              value={formPlan}
              onChange={(e) => setFormPlan(e.target.value)}
            >
              <option value="basic">Basic</option>
              <option value="pro">Pro</option>
              <option value="enterprise">Enterprise</option>
            </select>

            <div style={modalBtnRow}>
              <button type="button" style={cancelBtnStyle} onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button
                type="submit"
                style={{ ...submitBtnStyle, opacity: submitting ? 0.7 : 1 }}
                disabled={submitting}
              >
                {submitting ? "Creating..." : "Create Shop"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
