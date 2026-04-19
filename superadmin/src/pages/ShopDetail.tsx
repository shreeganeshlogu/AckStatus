import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import client from "../api/client";

interface ShopInfo {
  id: number;
  name: string;
  phone: string;
  address: string;
  plan: string;
  is_active: boolean;
  agent_count: number;
  order_count: number;
  settings: {
    feature_flags: Record<string, boolean>;
    max_agents: number;
  };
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

const backBtn: React.CSSProperties = {
  padding: "8px 16px",
  borderRadius: 6,
  border: "1px solid #2a3a5c",
  backgroundColor: "transparent",
  color: "#8892b0",
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
};

const contentStyle: React.CSSProperties = {
  padding: "24px 32px",
  maxWidth: 800,
  margin: "0 auto",
};

const cardStyle: React.CSSProperties = {
  backgroundColor: "#16213e",
  borderRadius: 8,
  padding: 24,
  marginBottom: 20,
};

const cardTitle: React.CSSProperties = {
  fontSize: 16,
  fontWeight: 600,
  color: "#ffffff",
  marginBottom: 16,
  paddingBottom: 12,
  borderBottom: "1px solid #2a3a5c",
};

const infoRow: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  padding: "8px 0",
  fontSize: 14,
};

const infoLabel: React.CSSProperties = {
  color: "#8892b0",
};

const infoValue: React.CSSProperties = {
  color: "#e0e0e0",
  fontWeight: 500,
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
};

const selectStyle: React.CSSProperties = {
  ...inputStyle,
  appearance: "auto" as any,
};

const checkboxRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "8px 0",
  fontSize: 14,
  color: "#e0e0e0",
};

const saveBtnStyle: React.CSSProperties = {
  padding: "10px 24px",
  borderRadius: 6,
  border: "none",
  backgroundColor: "#1a73e8",
  color: "#ffffff",
  fontSize: 14,
  fontWeight: 600,
  cursor: "pointer",
};

const toggleBtnActive: React.CSSProperties = {
  padding: "10px 24px",
  borderRadius: 6,
  border: "none",
  backgroundColor: "#ff6b6b",
  color: "#ffffff",
  fontSize: 14,
  fontWeight: 600,
  cursor: "pointer",
};

const toggleBtnInactive: React.CSSProperties = {
  padding: "10px 24px",
  borderRadius: 6,
  border: "none",
  backgroundColor: "#2ed573",
  color: "#ffffff",
  fontSize: 14,
  fontWeight: 600,
  cursor: "pointer",
};

const btnRow: React.CSSProperties = {
  display: "flex",
  gap: 12,
  marginTop: 16,
};

const msgSuccess: React.CSSProperties = {
  color: "#2ed573",
  fontSize: 13,
  marginTop: 12,
};

const msgError: React.CSSProperties = {
  color: "#ff6b6b",
  fontSize: 13,
  marginTop: 12,
};

export default function ShopDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Editable settings
  const [plan, setPlan] = useState("");
  const [maxAgents, setMaxAgents] = useState(0);
  const [featureFlags, setFeatureFlags] = useState<Record<string, boolean>>({});

  const fetchShop = async () => {
    try {
      const res = await client.get(`/superadmin/shops/${id}`);
      const data: ShopInfo = res.data;
      setShop(data);
      setPlan(data.plan);
      setMaxAgents(data.settings?.max_agents ?? 0);
      setFeatureFlags(data.settings?.feature_flags ?? {});
    } catch {
      // handled by interceptor
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShop();
  }, [id]);

  const handleSave = async () => {
    setMessage(null);
    setSaving(true);
    try {
      await client.patch(`/superadmin/shops/${id}/settings`, {
        plan,
        max_agents: maxAgents,
        feature_flags: featureFlags,
      });
      setMessage({ text: "Settings saved successfully.", type: "success" });
      fetchShop();
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.detail || "Failed to save settings.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async () => {
    setMessage(null);
    setToggling(true);
    try {
      await client.patch(`/superadmin/shops/${id}/toggle`);
      setMessage({
        text: `Shop ${shop?.is_active ? "deactivated" : "activated"} successfully.`,
        type: "success",
      });
      fetchShop();
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.detail || "Failed to toggle shop status.",
        type: "error",
      });
    } finally {
      setToggling(false);
    }
  };

  const handleFlagToggle = (key: string) => {
    setFeatureFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (loading) {
    return (
      <>
        <div style={headerStyle}>
          <div style={headerTitle}>Shop Detail</div>
        </div>
        <div style={contentStyle}>
          <div style={{ color: "#8892b0", padding: 48, textAlign: "center" }}>Loading...</div>
        </div>
      </>
    );
  }

  if (!shop) {
    return (
      <>
        <div style={headerStyle}>
          <div style={headerTitle}>Shop Detail</div>
          <button style={backBtn} onClick={() => navigate("/")}>
            Back
          </button>
        </div>
        <div style={contentStyle}>
          <div style={{ color: "#ff6b6b", padding: 48, textAlign: "center" }}>Shop not found.</div>
        </div>
      </>
    );
  }

  const flagKeys = Object.keys(featureFlags);

  return (
    <>
      <div style={headerStyle}>
        <div style={headerTitle}>{shop.name}</div>
        <button style={backBtn} onClick={() => navigate("/")}>
          Back to Shops
        </button>
      </div>
      <div style={contentStyle}>
        {/* Shop Info */}
        <div style={cardStyle}>
          <div style={cardTitle}>Shop Information</div>
          <div style={infoRow}>
            <span style={infoLabel}>ID</span>
            <span style={infoValue}>{shop.id}</span>
          </div>
          <div style={infoRow}>
            <span style={infoLabel}>Name</span>
            <span style={infoValue}>{shop.name}</span>
          </div>
          <div style={infoRow}>
            <span style={infoLabel}>Phone</span>
            <span style={infoValue}>{shop.phone}</span>
          </div>
          <div style={infoRow}>
            <span style={infoLabel}>Address</span>
            <span style={infoValue}>{shop.address}</span>
          </div>
          <div style={infoRow}>
            <span style={infoLabel}>Agents</span>
            <span style={infoValue}>{shop.agent_count}</span>
          </div>
          <div style={infoRow}>
            <span style={infoLabel}>Orders</span>
            <span style={infoValue}>{shop.order_count}</span>
          </div>
          <div style={infoRow}>
            <span style={infoLabel}>Status</span>
            <span style={shop.is_active ? badgeActive : badgeInactive}>
              {shop.is_active ? "Active" : "Inactive"}
            </span>
          </div>
        </div>

        {/* Settings */}
        <div style={cardStyle}>
          <div style={cardTitle}>Settings</div>

          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Plan</label>
            <select style={selectStyle} value={plan} onChange={(e) => setPlan(e.target.value)}>
              <option value="basic">Basic</option>
              <option value="pro">Pro</option>
              <option value="enterprise">Enterprise</option>
            </select>
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Max Agents</label>
            <input
              style={inputStyle}
              type="number"
              min={0}
              value={maxAgents}
              onChange={(e) => setMaxAgents(parseInt(e.target.value) || 0)}
            />
          </div>

          {flagKeys.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <label style={labelStyle}>Feature Flags</label>
              {flagKeys.map((key) => (
                <label key={key} style={checkboxRow}>
                  <input
                    type="checkbox"
                    checked={featureFlags[key]}
                    onChange={() => handleFlagToggle(key)}
                    style={{ width: 16, height: 16, accentColor: "#1a73e8" }}
                  />
                  {key}
                </label>
              ))}
            </div>
          )}

          {flagKeys.length === 0 && (
            <div style={{ color: "#8892b0", fontSize: 13, marginBottom: 8 }}>
              No feature flags configured for this shop.
            </div>
          )}

          <div style={btnRow}>
            <button
              style={{ ...saveBtnStyle, opacity: saving ? 0.7 : 1 }}
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
            <button
              style={{
                ...(shop.is_active ? toggleBtnActive : toggleBtnInactive),
                opacity: toggling ? 0.7 : 1,
              }}
              onClick={handleToggle}
              disabled={toggling}
            >
              {toggling
                ? "Updating..."
                : shop.is_active
                ? "Deactivate Shop"
                : "Activate Shop"}
            </button>
          </div>

          {message && (
            <div style={message.type === "success" ? msgSuccess : msgError}>{message.text}</div>
          )}
        </div>
      </div>
    </>
  );
}
