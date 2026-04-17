import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/client";
import type { OrderDetail as OrderDetailType } from "../types";
import StatusStepper from "../components/StatusStepper";
import { formatDate } from "../utils/format";

export default function OrderDetail() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [order, setOrder] = useState<OrderDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [otp, setOtp] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchOrder = async () => {
    try {
      const res = await api.get<OrderDetailType>(`/orders/${code}`);
      setOrder(res.data);
    } catch {
      setError("Order not found");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
  }, [code]);

  const handleAdvance = async () => {
    setActionLoading(true);
    setError("");
    try {
      await api.patch(`/orders/${code}/step`);
      await fetchOrder();
    } catch (err: unknown) {
      setError((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Failed to advance");
    } finally {
      setActionLoading(false);
    }
  };

  const handlePickup = async () => {
    setActionLoading(true);
    setError("");
    try {
      await api.post(`/orders/${code}/pickup`, { otp: otp || undefined });
      await fetchOrder();
    } catch (err: unknown) {
      setError((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Failed to pickup");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <p>Loading...</p>;
  if (!order) return <p>Order not found</p>;

  const isLastStep = order.current_step >= order.total_steps - 1;
  const isActive = order.status === "active";

  return (
    <div style={{ maxWidth: "700px", margin: "0 auto" }}>
      <button onClick={() => navigate("/")} style={{ marginBottom: "16px", background: "none", border: "none", color: "#16213e", cursor: "pointer" }}>
        &larr; Back to Dashboard
      </button>

      <div style={{ background: "#fff", padding: "24px", borderRadius: "8px", marginBottom: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <h2 style={{ margin: 0 }}>Order {order.order_code}</h2>
          <span style={{
            padding: "4px 16px",
            borderRadius: "12px",
            fontSize: "14px",
            fontWeight: "bold",
            background: order.status === "active" ? "#e8f5e9" : order.status === "completed" ? "#e3f2fd" : "#f5f5f5",
            color: order.status === "active" ? "#2e7d32" : order.status === "completed" ? "#1565c0" : "#666",
          }}>
            {order.status.toUpperCase()}
          </span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "20px" }}>
          <div><strong>Customer:</strong> {order.customer_name}</div>
          <div><strong>Phone:</strong> {order.customer_phone}</div>
          <div><strong>Items:</strong> {order.items_note || "-"}</div>
          <div><strong>Created:</strong> {formatDate(order.created_at)}</div>
          {order.estimated_at && <div><strong>Estimated:</strong> {formatDate(order.estimated_at)}</div>}
        </div>

        <StatusStepper steps={order.steps} currentStep={order.current_step} />

        {error && <p style={{ color: "#e94560", marginTop: "12px" }}>{error}</p>}

        {isActive && (
          <div style={{ display: "flex", gap: "12px", marginTop: "20px" }}>
            {!isLastStep && (
              <button
                onClick={handleAdvance}
                disabled={actionLoading}
                style={{ padding: "10px 20px", background: "#16213e", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
              >
                {actionLoading ? "Updating..." : `Advance to: ${order.steps[order.current_step + 1]}`}
              </button>
            )}
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              {order.otp_required && (
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter OTP"
                  maxLength={6}
                  style={{ padding: "10px", border: "1px solid #ddd", borderRadius: "4px", width: "120px" }}
                />
              )}
              <button
                onClick={handlePickup}
                disabled={actionLoading}
                style={{ padding: "10px 20px", background: "#2e7d32", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
              >
                {actionLoading ? "Processing..." : "Mark as Picked Up"}
              </button>
            </div>
          </div>
        )}
      </div>

      {order.status_log.length > 0 && (
        <div style={{ background: "#fff", padding: "24px", borderRadius: "8px" }}>
          <h3 style={{ marginTop: 0 }}>Status History</h3>
          {order.status_log.map((log, i) => (
            <div key={i} style={{ padding: "8px 0", borderBottom: i < order.status_log.length - 1 ? "1px solid #eee" : "none" }}>
              <span style={{ color: "#666", fontSize: "13px" }}>{formatDate(log.changed_at)}</span>
              <span style={{ marginLeft: "12px" }}>{log.from_step_name} &rarr; {log.to_step_name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
