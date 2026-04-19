import { useEffect, useState } from "react";
import api from "../api/client";
import type { BroadcastInfo } from "../types";
import { formatDate } from "../utils/format";

export default function Broadcasts() {
  const [broadcasts, setBroadcasts] = useState<BroadcastInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [message, setMessage] = useState("");
  const [days, setDays] = useState(30);
  const [sending, setSending] = useState(false);

  const fetchBroadcasts = () => {
    api.get("/broadcasts").then((res) => {
      setBroadcasts(res.data.items);
      setLoading(false);
    });
  };

  useEffect(() => { fetchBroadcasts(); }, []);

  const sendBroadcast = async () => {
    setSending(true);
    try {
      await api.post("/broadcasts", {
        message,
        audience: { days_since_last_order: days },
      });
      setMessage("");
      setShowCreate(false);
      // Refresh after a moment to get updated counts
      setTimeout(fetchBroadcasts, 2000);
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to send");
    } finally {
      setSending(false);
    }
  };

  if (loading) return <p>Loading...</p>;

  return (
    <div style={{ maxWidth: "800px", margin: "0 auto" }}>
      <div className="page-header">
        <h2 style={{ margin: 0 }}>Broadcasts</h2>
        <button onClick={() => setShowCreate(!showCreate)} className="btn-primary" style={{ fontSize: "13px" }}>
          {showCreate ? "Cancel" : "+ New Broadcast"}
        </button>
      </div>

      {showCreate && (
        <div className="card" style={{ marginBottom: "16px" }}>
          <h3 style={{ marginTop: 0 }}>Send Broadcast</h3>
          <div style={{ marginBottom: "12px" }}>
            <label style={{ fontSize: "13px", fontWeight: "500", color: "#555" }}>Message</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              placeholder="e.g., 20% off this weekend! Visit us at Quick Wash Laundry."
              style={{ width: "100%", marginTop: "4px" }}
            />
          </div>
          <div style={{ marginBottom: "16px" }}>
            <label style={{ fontSize: "13px", fontWeight: "500", color: "#555" }}>Send to customers who ordered in the last</label>
            <div style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
              {[7, 30, 60, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={days === d ? "btn-primary" : "btn-outline"}
                  style={{ fontSize: "12px", padding: "6px 14px" }}
                >
                  {d} days
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={sendBroadcast}
            disabled={sending || !message.trim()}
            className="btn-primary"
            style={{ fontSize: "14px" }}
          >
            {sending ? "Sending..." : "Send Broadcast"}
          </button>
          <p style={{ fontSize: "12px", color: "#888", marginTop: "8px" }}>
            Messages will be sent in the background. Delivery may take a few minutes.
          </p>
        </div>
      )}

      {broadcasts.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "48px", color: "#999" }}>
          No broadcasts sent yet
        </div>
      ) : (
        broadcasts.map((b) => (
          <div key={b.id} className="card" style={{ marginBottom: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
              <div>
                <p style={{ margin: "0 0 8px", fontSize: "15px" }}>{b.message}</p>
                <div style={{ display: "flex", gap: "12px", fontSize: "13px", color: "#666" }}>
                  <span>Audience: last {b.audience_filter.days_since_last_order} days</span>
                  <span>|</span>
                  <span>{formatDate(b.created_at)}</span>
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <span className="badge" style={{
                  background: b.status === "completed" ? "#e8f5e9" : b.status === "sending" ? "#fff3e0" : "#f5f5f5",
                  color: b.status === "completed" ? "#2e7d32" : b.status === "sending" ? "#e65100" : "#666",
                }}>
                  {b.status}
                </span>
                {b.total_recipients > 0 && (
                  <p style={{ margin: "8px 0 0", fontSize: "13px", color: "#666" }}>
                    {b.sent_count}/{b.total_recipients} sent
                    {b.failed_count > 0 && <span style={{ color: "#c62828" }}>, {b.failed_count} failed</span>}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
