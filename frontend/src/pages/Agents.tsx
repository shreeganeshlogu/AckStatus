import { useEffect, useState } from "react";
import api from "../api/client";
import type { AgentInfo } from "../types";

const PERMISSION_LABELS: Record<string, string> = {
  can_create_orders: "Create Orders",
  can_advance_status: "Advance Status",
  can_handle_pickup: "Handle Pickup",
  can_apply_discounts: "Apply Discounts",
  can_view_customer_history: "View Customer History",
  can_view_phone: "View Phone Numbers",
};

export default function Agents() {
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editPerms, setEditPerms] = useState<Record<string, boolean>>({});

  const fetchAgents = () => {
    api.get("/agents").then((res) => {
      setAgents(res.data.agents);
      setLoading(false);
    });
  };

  useEffect(() => { fetchAgents(); }, []);

  const createAgent = async () => {
    setCreating(true);
    try {
      await api.post("/agents", { username: newUsername, password: newPassword });
      setShowCreate(false);
      setNewUsername("");
      setNewPassword("");
      fetchAgents();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to create agent");
    } finally {
      setCreating(false);
    }
  };

  const toggleAgent = async (id: string, active: boolean) => {
    await api.patch(`/agents/${id}`, { is_active: !active });
    fetchAgents();
  };

  const startEdit = (agent: AgentInfo) => {
    setEditId(agent.id);
    setEditPerms({ ...agent.permissions });
  };

  const savePerms = async () => {
    if (!editId) return;
    await api.patch(`/agents/${editId}`, { permissions: editPerms });
    setEditId(null);
    fetchAgents();
  };

  if (loading) return <p>Loading...</p>;

  return (
    <div style={{ maxWidth: "800px", margin: "0 auto" }}>
      <div className="page-header">
        <h2 style={{ margin: 0 }}>Agents ({agents.length})</h2>
        <button onClick={() => setShowCreate(!showCreate)} className="btn-primary" style={{ fontSize: "13px" }}>
          {showCreate ? "Cancel" : "+ Add Agent"}
        </button>
      </div>

      {showCreate && (
        <div className="card" style={{ marginBottom: "16px" }}>
          <h3 style={{ marginTop: 0 }}>New Agent</h3>
          <div style={{ display: "flex", gap: "12px", alignItems: "end" }}>
            <div>
              <label style={{ fontSize: "12px", color: "#666" }}>Username</label>
              <input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} style={{ width: "200px" }} />
            </div>
            <div>
              <label style={{ fontSize: "12px", color: "#666" }}>Password</label>
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} style={{ width: "200px" }} />
            </div>
            <button onClick={createAgent} disabled={creating || !newUsername || !newPassword} className="btn-primary" style={{ fontSize: "13px" }}>
              {creating ? "Creating..." : "Create"}
            </button>
          </div>
        </div>
      )}

      {agents.map((agent) => (
        <div key={agent.id} className="card" style={{ marginBottom: "12px", opacity: agent.is_active ? 1 : 0.6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <div>
              <strong style={{ fontSize: "16px" }}>{agent.username}</strong>
              {!agent.is_active && <span className="badge" style={{ marginLeft: "8px", background: "#fce4ec", color: "#c62828" }}>Disabled</span>}
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              {editId === agent.id ? (
                <button onClick={savePerms} className="btn-primary" style={{ fontSize: "12px", padding: "6px 12px" }}>Save</button>
              ) : (
                <button onClick={() => startEdit(agent)} className="btn-outline" style={{ fontSize: "12px", padding: "6px 12px" }}>Edit Permissions</button>
              )}
              <button
                onClick={() => toggleAgent(agent.id, agent.is_active)}
                className={agent.is_active ? "btn-danger" : "btn-success"}
                style={{ fontSize: "12px", padding: "6px 12px" }}
              >
                {agent.is_active ? "Disable" : "Enable"}
              </button>
            </div>
          </div>

          {editId === agent.id ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
              {Object.entries(PERMISSION_LABELS).map(([key, label]) => (
                <label key={key} style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={editPerms[key] ?? false}
                    onChange={(e) => setEditPerms({ ...editPerms, [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {Object.entries(agent.permissions).filter(([, v]) => v).map(([key]) => (
                <span key={key} className="badge" style={{ background: "#e8f5e9", color: "#2e7d32" }}>
                  {PERMISSION_LABELS[key] || key}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
