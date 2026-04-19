import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api/client";
import type { CustomerInfo } from "../types";
import { formatDate } from "../utils/format";

export default function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/customers/${id}`).then((res) => {
      setCustomer(res.data.customer);
      setOrders(res.data.orders);
      setNotes(res.data.customer.notes || "");
      setLoading(false);
    });
  }, [id]);

  const saveNotes = async () => {
    setSaving(true);
    await api.patch(`/customers/${id}/notes`, { notes });
    setSaving(false);
  };

  if (loading) return <p>Loading...</p>;
  if (!customer) return <p>Customer not found</p>;

  return (
    <div style={{ maxWidth: "800px", margin: "0 auto" }}>
      <Link to="/customers" style={{ color: "#16213e", fontSize: "14px" }}>&larr; Back to Customers</Link>

      <div className="card" style={{ marginTop: "12px", marginBottom: "16px" }}>
        <h2 style={{ marginTop: 0 }}>{customer.name}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", marginBottom: "16px" }}>
          <div><span style={{ color: "#888", fontSize: "12px" }}>Phone</span><br /><strong>{customer.phone || "****"}</strong></div>
          <div><span style={{ color: "#888", fontSize: "12px" }}>Total Orders</span><br /><strong>{customer.total_orders}</strong></div>
          <div><span style={{ color: "#888", fontSize: "12px" }}>Telegram</span><br /><strong>{customer.telegram_chat_id ? "Connected" : "Not connected"}</strong></div>
          <div><span style={{ color: "#888", fontSize: "12px" }}>First Order</span><br /><strong>{customer.first_order_at ? formatDate(customer.first_order_at) : "-"}</strong></div>
          <div><span style={{ color: "#888", fontSize: "12px" }}>Last Order</span><br /><strong>{customer.last_order_at ? formatDate(customer.last_order_at) : "-"}</strong></div>
        </div>

        <label style={{ fontSize: "13px", fontWeight: "500", color: "#555" }}>Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Add notes about this customer..."
          style={{ width: "100%", marginTop: "4px", marginBottom: "8px" }}
        />
        <button onClick={saveNotes} disabled={saving} className="btn-primary" style={{ fontSize: "13px" }}>
          {saving ? "Saving..." : "Save Notes"}
        </button>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Order History ({orders.length})</h3>
        {orders.length === 0 ? <p style={{ color: "#999" }}>No orders yet</p> : (
          <table>
            <thead>
              <tr>
                <th>Order Code</th>
                <th>Items</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o: any) => (
                <tr key={o.order_code}>
                  <td><Link to={`/orders/${o.order_code}`} style={{ fontWeight: "600" }}>{o.order_code}</Link></td>
                  <td style={{ fontSize: "13px", color: "#666" }}>{o.items_summary || "-"}</td>
                  <td style={{ fontWeight: "500" }}>{o.total.toFixed(2)}</td>
                  <td><span className="badge" style={{
                    background: o.payment_status === "paid" ? "#e8f5e9" : "#fff3e0",
                    color: o.payment_status === "paid" ? "#2e7d32" : "#e65100",
                  }}>{o.payment_status}</span></td>
                  <td><span className="badge" style={{
                    background: o.status === "completed" ? "#e3f2fd" : o.status === "active" ? "#e8f5e9" : "#f5f5f5",
                    color: o.status === "completed" ? "#1565c0" : o.status === "active" ? "#2e7d32" : "#666",
                  }}>{o.status}</span></td>
                  <td style={{ fontSize: "13px", color: "#888" }}>{formatDate(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
