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

  // Payment
  const [showPayment, setShowPayment] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");

  // Discount
  const [showDiscount, setShowDiscount] = useState(false);
  const [discType, setDiscType] = useState("percentage");
  const [discValue, setDiscValue] = useState("");

  const fetchOrder = async () => {
    try {
      const res = await api.get<OrderDetailType>(`/orders/${code}`);
      setOrder(res.data);
      setPayAmount(String(res.data.total));
    } catch {
      setError("Order not found");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOrder(); }, [code]);

  const handleAdvance = async () => {
    setActionLoading(true); setError("");
    try { await api.patch(`/orders/${code}/step`); await fetchOrder(); }
    catch (err: any) { setError(err.response?.data?.detail || "Failed"); }
    finally { setActionLoading(false); }
  };

  const handlePickup = async () => {
    setActionLoading(true); setError("");
    try { await api.post(`/orders/${code}/pickup`, { otp: otp || undefined }); await fetchOrder(); }
    catch (err: any) { setError(err.response?.data?.detail || "Failed"); }
    finally { setActionLoading(false); }
  };

  const handlePayment = async () => {
    setActionLoading(true); setError("");
    try { await api.post(`/orders/${code}/payment`, { amount: parseFloat(payAmount), method: payMethod }); setShowPayment(false); await fetchOrder(); }
    catch (err: any) { setError(err.response?.data?.detail || "Failed"); }
    finally { setActionLoading(false); }
  };

  const handleDiscount = async () => {
    setActionLoading(true); setError("");
    try { await api.post(`/orders/${code}/discount`, { discount_type: discType, discount_value: parseFloat(discValue) }); setShowDiscount(false); await fetchOrder(); }
    catch (err: any) { setError(err.response?.data?.detail || "Failed"); }
    finally { setActionLoading(false); }
  };

  if (loading) return <p>Loading...</p>;
  if (!order) return <p>Order not found</p>;

  const isLastStep = order.current_step >= order.total_steps - 1;
  const isActive = order.status === "active";

  return (
    <div style={{ maxWidth: "700px", margin: "0 auto" }}>
      <button onClick={() => navigate("/")} className="btn-outline" style={{ marginBottom: "16px", fontSize: "13px" }}>&larr; Back</button>

      <div className="card" style={{ marginBottom: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <h2 style={{ margin: 0 }}>Order {order.order_code}</h2>
          <div style={{ display: "flex", gap: "8px" }}>
            <span className="badge" style={{
              background: order.status === "active" ? "#e8f5e9" : order.status === "completed" ? "#e3f2fd" : "#f5f5f5",
              color: order.status === "active" ? "#2e7d32" : order.status === "completed" ? "#1565c0" : "#666",
            }}>{order.status.toUpperCase()}</span>
            <span className="badge" style={{
              background: order.payment_status === "paid" ? "#e8f5e9" : "#fff3e0",
              color: order.payment_status === "paid" ? "#2e7d32" : "#e65100",
            }}>{order.payment_status.toUpperCase()}</span>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "16px", fontSize: "14px" }}>
          <div><strong>Customer:</strong> {order.customer_name}</div>
          <div><strong>Phone:</strong> {order.customer_phone}</div>
          {order.items_summary && <div><strong>Items:</strong> {order.items_summary}</div>}
          {order.items_note && <div><strong>Note:</strong> {order.items_note}</div>}
          <div><strong>Created:</strong> {formatDate(order.created_at)}</div>
          {order.estimated_at && <div><strong>Estimated:</strong> {formatDate(order.estimated_at)}</div>}
        </div>

        {/* Pricing */}
        <div style={{ padding: "12px 16px", background: "#f5f6fa", borderRadius: "8px", marginBottom: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", marginBottom: "4px" }}>
            <span>Subtotal</span><span>{order.subtotal.toFixed(2)}</span>
          </div>
          {order.discount_type && order.discount_value && (
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "#e65100", marginBottom: "4px" }}>
              <span>Discount ({order.discount_type})</span><span>-{order.discount_value.toFixed(2)}</span>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "16px", fontWeight: "bold", borderTop: "1px solid #ddd", paddingTop: "6px" }}>
            <span>Total</span><span>{order.total.toFixed(2)}</span>
          </div>
        </div>

        <StatusStepper steps={order.steps} currentStep={order.current_step} />

        {error && <p style={{ color: "#e94560", marginTop: "12px" }}>{error}</p>}

        {/* Actions */}
        <div style={{ display: "flex", gap: "8px", marginTop: "20px", flexWrap: "wrap" }}>
          {isActive && !isLastStep && (
            <button onClick={handleAdvance} disabled={actionLoading} className="btn-primary" style={{ fontSize: "13px" }}>
              Advance to: {order.steps[order.current_step + 1]}
            </button>
          )}
          {isActive && (
            <>
              <button onClick={() => setShowDiscount(!showDiscount)} className="btn-outline" style={{ fontSize: "13px" }}>Discount</button>
              <button onClick={() => setShowPayment(!showPayment)} className="btn-outline" style={{ fontSize: "13px" }}>
                {order.payment_status === "paid" ? "Update Payment" : "Record Payment"}
              </button>
              <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                {order.otp_required && <input type="text" value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="OTP" maxLength={6} style={{ width: "80px", fontSize: "13px" }} />}
                <button onClick={handlePickup} disabled={actionLoading} className="btn-success" style={{ fontSize: "13px" }}>Pickup</button>
              </div>
            </>
          )}
          <button onClick={() => window.open(`/api/orders/${order.order_code}/receipt`, '_blank')} className="btn-outline" style={{ fontSize: "13px" }}>Receipt PDF</button>
        </div>

        {/* Payment form */}
        {showPayment && (
          <div style={{ marginTop: "12px", padding: "12px", background: "#f5f6fa", borderRadius: "8px" }}>
            <div style={{ display: "flex", gap: "8px", alignItems: "end" }}>
              <div>
                <label style={{ fontSize: "12px", color: "#666" }}>Amount</label>
                <input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} style={{ width: "120px" }} />
              </div>
              <div>
                <label style={{ fontSize: "12px", color: "#666" }}>Method</label>
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} style={{ width: "100px" }}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <button onClick={handlePayment} disabled={actionLoading} className="btn-primary" style={{ fontSize: "13px" }}>Save</button>
            </div>
          </div>
        )}

        {/* Discount form */}
        {showDiscount && (
          <div style={{ marginTop: "12px", padding: "12px", background: "#f5f6fa", borderRadius: "8px" }}>
            <div style={{ display: "flex", gap: "8px", alignItems: "end" }}>
              <div>
                <label style={{ fontSize: "12px", color: "#666" }}>Type</label>
                <select value={discType} onChange={(e) => setDiscType(e.target.value)} style={{ width: "130px" }}>
                  <option value="percentage">Percentage (%)</option>
                  <option value="flat">Flat Amount</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: "12px", color: "#666" }}>Value</label>
                <input type="number" value={discValue} onChange={(e) => setDiscValue(e.target.value)} placeholder={discType === "percentage" ? "10" : "50"} style={{ width: "100px" }} />
              </div>
              <button onClick={handleDiscount} disabled={actionLoading} className="btn-primary" style={{ fontSize: "13px" }}>Apply</button>
            </div>
          </div>
        )}
      </div>

      {/* Status History */}
      {order.status_log.length > 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Status History</h3>
          {order.status_log.map((log, i) => (
            <div key={i} style={{ padding: "8px 0", borderBottom: i < order.status_log.length - 1 ? "1px solid #eee" : "none", fontSize: "13px" }}>
              <span style={{ color: "#888" }}>{formatDate(log.changed_at)}</span>
              <span style={{ marginLeft: "12px" }}>{log.from_step_name} &rarr; {log.to_step_name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
