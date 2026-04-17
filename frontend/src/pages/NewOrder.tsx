import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import api from "../api/client";
import type { Order, ShopInfo } from "../types";

export default function NewOrder() {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [itemQtys, setItemQtys] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [estimatedAt, setEstimatedAt] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<Order | null>(null);
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.get<ShopInfo>("/shop").then((res) => setShop(res.data));
  }, []);

  const updateQty = (type: string, delta: number) => {
    setItemQtys((prev) => {
      const current = prev[type] || 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const { [type]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [type]: next };
    });
  };

  const totalItems = Object.values(itemQtys).reduce((sum, q) => sum + q, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const items = Object.entries(itemQtys)
        .filter(([, qty]) => qty > 0)
        .map(([type, qty]) => ({ type, qty }));

      const payload: Record<string, unknown> = {
        customer_phone: phone,
        customer_name: name,
      };
      if (items.length > 0) payload.items = items;
      if (note) payload.items_note = note;
      if (estimatedAt) payload.estimated_at = new Date(estimatedAt).toISOString();
      const res = await api.post<Order>("/orders", payload);
      setCreated(res.data);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Failed to create order";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (created) {
    const botUsername = shop?.telegram_bot_username;
    const deepLink = botUsername
      ? `https://t.me/${botUsername}?start=${created.order_code}`
      : null;

    return (
      <div style={{ maxWidth: "500px", margin: "0 auto" }} className="card">
        <h2 style={{ color: "#2e7d32", marginTop: 0 }}>Order Created</h2>
        <div style={{ background: "#f5f6fa", padding: "20px", borderRadius: "8px", marginBottom: "16px" }}>
          <p style={{ margin: "4px 0", fontSize: "18px" }}><strong>Order Code:</strong> {created.order_code}</p>
          <p style={{ margin: "4px 0" }}><strong>Customer:</strong> {created.customer_name}</p>
          <p style={{ margin: "4px 0" }}><strong>Phone:</strong> {created.customer_phone}</p>
          {created.items_summary && <p style={{ margin: "4px 0" }}><strong>Items:</strong> {created.items_summary}</p>}
          {created.items_note && <p style={{ margin: "4px 0" }}><strong>Note:</strong> {created.items_note}</p>}
          {created.otp && <p style={{ margin: "4px 0", color: "#e94560" }}><strong>OTP:</strong> {created.otp}</p>}
          <p style={{ margin: "4px 0" }}><strong>Status:</strong> {created.current_step_name}</p>
        </div>

        {deepLink && (
          <div style={{
            background: "#e3f2fd",
            padding: "20px",
            borderRadius: "8px",
            marginBottom: "16px",
            textAlign: "center",
          }}>
            <h3 style={{ margin: "0 0 8px", color: "#1565c0" }}>Get Updates on Telegram</h3>
            <p style={{ margin: "0 0 16px", color: "#666", fontSize: "14px" }}>
              Ask the customer to scan this QR code to receive order updates
            </p>
            <div style={{ background: "#fff", display: "inline-block", padding: "16px", borderRadius: "8px", marginBottom: "12px" }}>
              <QRCodeSVG value={deepLink} size={200} />
            </div>
            <div>
              <a href={deepLink} target="_blank" rel="noopener noreferrer" style={{ fontSize: "13px", wordBreak: "break-all" }}>
                {deepLink}
              </a>
            </div>
            <button
              onClick={() => navigator.clipboard.writeText(deepLink)}
              style={{ marginTop: "8px", padding: "6px 16px", background: "#1565c0", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "13px" }}
            >
              Copy Link
            </button>
          </div>
        )}

        <div style={{ display: "flex", gap: "12px" }}>
          <button
            onClick={() => { setCreated(null); setPhone(""); setName(""); setItemQtys({}); setNote(""); setEstimatedAt(""); }}
            className="btn-primary"
          >
            Create Another
          </button>
          <button onClick={() => navigate("/")} className="btn-secondary">
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "500px", margin: "0 auto" }} className="card">
      <h2 style={{ marginTop: 0 }}>New Order</h2>
      {error && (
        <div style={{ background: "#fce4ec", color: "#c62828", padding: "10px 14px", borderRadius: "6px", marginBottom: "16px", fontSize: "13px" }}>
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit}>
        {/* Phone */}
        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: "500", color: "#555" }}>Phone Number *</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit phone number"
            pattern="\d{10}"
            required
            style={{ width: "100%" }}
          />
        </div>

        {/* Name */}
        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: "500", color: "#555" }}>Customer Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            style={{ width: "100%" }}
          />
        </div>

        {/* Item Picker */}
        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", marginBottom: "8px", fontSize: "13px", fontWeight: "500", color: "#555" }}>
            Items {totalItems > 0 && <span style={{ color: "#1565c0" }}>({totalItems} items)</span>}
          </label>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
            gap: "8px",
          }}>
            {shop?.item_types.map((type) => {
              const qty = itemQtys[type] || 0;
              return (
                <div
                  key={type}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: qty > 0 ? "2px solid #16213e" : "1px solid #dde1e6",
                    background: qty > 0 ? "#f0f4ff" : "#fff",
                    transition: "all 0.15s",
                  }}
                >
                  <span style={{ fontSize: "13px", fontWeight: qty > 0 ? "600" : "400" }}>{type}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <button
                      type="button"
                      onClick={() => updateQty(type, -1)}
                      disabled={qty === 0}
                      style={{
                        width: "26px",
                        height: "26px",
                        borderRadius: "50%",
                        border: "1px solid #ddd",
                        background: "#fff",
                        fontSize: "16px",
                        lineHeight: "1",
                        cursor: qty === 0 ? "default" : "pointer",
                        padding: 0,
                        color: qty === 0 ? "#ccc" : "#333",
                      }}
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="0"
                      value={qty || ""}
                      placeholder="0"
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 0;
                        setItemQtys((prev) => {
                          if (val <= 0) {
                            const { [type]: _, ...rest } = prev;
                            return rest;
                          }
                          return { ...prev, [type]: val };
                        });
                      }}
                      style={{
                        width: "36px",
                        textAlign: "center",
                        fontSize: "14px",
                        fontWeight: "600",
                        border: "1px solid #dde1e6",
                        borderRadius: "4px",
                        padding: "2px 0",
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => updateQty(type, 1)}
                      style={{
                        width: "26px",
                        height: "26px",
                        borderRadius: "50%",
                        border: "1px solid #16213e",
                        background: "#16213e",
                        color: "#fff",
                        fontSize: "16px",
                        lineHeight: "1",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Notes */}
        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: "500", color: "#555" }}>Special Instructions</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="e.g., handle saree with care, stain on collar"
            style={{ width: "100%" }}
          />
        </div>

        {/* Estimated Completion */}
        <div style={{ marginBottom: "24px" }}>
          <label style={{ display: "block", marginBottom: "8px", fontSize: "13px", fontWeight: "500", color: "#555" }}>Estimated Completion</label>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "10px" }}>
            {[
              { label: "2 hours", hours: 2 },
              { label: "4 hours", hours: 4 },
              { label: "6 hours", hours: 6 },
              { label: "Tomorrow 10 AM", hours: -1 },
              { label: "Tomorrow 6 PM", hours: -2 },
            ].map((opt) => {
              const getTime = () => {
                const d = new Date();
                if (opt.hours === -1) {
                  d.setDate(d.getDate() + 1);
                  d.setHours(10, 0, 0, 0);
                } else if (opt.hours === -2) {
                  d.setDate(d.getDate() + 1);
                  d.setHours(18, 0, 0, 0);
                } else {
                  d.setHours(d.getHours() + opt.hours);
                  d.setMinutes(0, 0, 0);
                }
                return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}T${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
              };
              const timeVal = getTime();
              const isSelected = estimatedAt === timeVal;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setEstimatedAt(timeVal)}
                  style={{
                    padding: "6px 14px",
                    fontSize: "13px",
                    borderRadius: "16px",
                    border: isSelected ? "2px solid #16213e" : "1px solid #dde1e6",
                    background: isSelected ? "#16213e" : "#fff",
                    color: isSelected ? "#fff" : "#333",
                    cursor: "pointer",
                    fontWeight: isSelected ? "600" : "400",
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
            {estimatedAt && (
              <button
                type="button"
                onClick={() => setEstimatedAt("")}
                style={{
                  padding: "6px 14px",
                  fontSize: "13px",
                  borderRadius: "16px",
                  border: "1px solid #e94560",
                  background: "#fff",
                  color: "#e94560",
                  cursor: "pointer",
                }}
              >
                Clear
              </button>
            )}
          </div>
          <input
            type="datetime-local"
            value={estimatedAt}
            onChange={(e) => setEstimatedAt(e.target.value)}
            min={(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}T${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; })()}
            style={{ width: "100%" }}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-primary"
          style={{ width: "100%", padding: "12px", fontSize: "15px" }}
        >
          {loading ? "Creating..." : "Create Order"}
        </button>
      </form>
    </div>
  );
}
