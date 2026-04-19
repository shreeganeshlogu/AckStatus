import { useEffect, useState } from "react";
import api from "../api/client";
import type { ShopInfo, ItemType } from "../types";

export default function Settings() {
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const [itemTypes, setItemTypes] = useState<ItemType[]>([]);
  const [loading, setLoading] = useState(true);

  const [savingSteps, setSavingSteps] = useState(false);
  const [stepsMsg, setStepsMsg] = useState("");
  const [savingItems, setSavingItems] = useState(false);
  const [itemsMsg, setItemsMsg] = useState("");

  useEffect(() => {
    api.get<ShopInfo>("/shop").then((res) => {
      setShop(res.data);
      setSteps(res.data.steps);
      setItemTypes(res.data.item_types);
      setLoading(false);
    });
  }, []);

  const saveSteps = async () => {
    setSavingSteps(true); setStepsMsg("");
    try { const res = await api.patch("/shop/steps", { steps }); setStepsMsg(res.data.message); }
    catch (err: any) { setStepsMsg(err.response?.data?.detail || "Failed"); }
    finally { setSavingSteps(false); }
  };

  const saveItemTypes = async () => {
    setSavingItems(true); setItemsMsg("");
    try { const res = await api.patch("/shop/item-types", { item_types: itemTypes }); setItemsMsg(res.data.message); }
    catch (err: any) { setItemsMsg(err.response?.data?.detail || "Failed"); }
    finally { setSavingItems(false); }
  };

  if (loading) return <p>Loading...</p>;
  if (!shop) return <p>Shop not found</p>;

  return (
    <div style={{ maxWidth: "700px", margin: "0 auto" }}>
      {/* Shop Info */}
      <div className="card" style={{ marginBottom: "16px" }}>
        <h2 style={{ marginTop: 0 }}>Shop Info</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px 24px" }}>
          <div><span style={{ color: "#888", fontSize: "12px" }}>Name</span><br /><strong>{shop.name}</strong></div>
          <div><span style={{ color: "#888", fontSize: "12px" }}>Phone</span><br /><strong>{shop.phone || "-"}</strong></div>
          <div><span style={{ color: "#888", fontSize: "12px" }}>Address</span><br /><strong>{shop.address || "-"}</strong></div>
          <div><span style={{ color: "#888", fontSize: "12px" }}>Currency</span><br /><strong>{shop.currency}</strong></div>
          <div><span style={{ color: "#888", fontSize: "12px" }}>OTP Required</span><br /><strong>{shop.otp_required ? "Yes" : "No"}</strong></div>
          <div><span style={{ color: "#888", fontSize: "12px" }}>Auto Archive</span><br /><strong>{shop.auto_archive_days} days</strong></div>
          {shop.telegram_bot_username && <div><span style={{ color: "#888", fontSize: "12px" }}>Telegram Bot</span><br /><strong>@{shop.telegram_bot_username}</strong></div>}
        </div>
      </div>

      {/* Workflow Steps */}
      <div className="card" style={{ marginBottom: "16px" }}>
        <h2 style={{ marginTop: 0 }}>Workflow Steps</h2>
        {steps.map((step, i) => (
          <div key={i} style={{ display: "flex", gap: "8px", marginBottom: "8px", alignItems: "center" }}>
            <span style={{ width: "28px", color: "#888", fontSize: "13px" }}>{i + 1}.</span>
            <input value={step} onChange={(e) => { const u = [...steps]; u[i] = e.target.value; setSteps(u); }} style={{ flex: 1 }} />
            {steps.length > 2 && <button onClick={() => setSteps(steps.filter((_, idx) => idx !== i))} className="btn-danger" style={{ fontSize: "12px", padding: "6px 10px" }}>Remove</button>}
          </div>
        ))}
        <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
          {steps.length < 10 && <button onClick={() => setSteps([...steps, ""])} className="btn-secondary" style={{ fontSize: "13px" }}>+ Add Step</button>}
          <button onClick={saveSteps} disabled={savingSteps} className="btn-primary" style={{ fontSize: "13px" }}>{savingSteps ? "Saving..." : "Save Steps"}</button>
        </div>
        {stepsMsg && <p style={{ marginTop: "8px", color: "#2e7d32", fontSize: "13px" }}>{stepsMsg}</p>}
      </div>

      {/* Item Types with Prices */}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Item Types & Pricing ({shop.currency})</h2>
        {itemTypes.map((item, i) => (
          <div key={i} style={{ display: "flex", gap: "8px", marginBottom: "8px", alignItems: "center" }}>
            <input value={item.name} onChange={(e) => { const u = [...itemTypes]; u[i] = { ...u[i], name: e.target.value }; setItemTypes(u); }} placeholder="Item name" style={{ flex: 1 }} />
            <input type="number" value={item.price} onChange={(e) => { const u = [...itemTypes]; u[i] = { ...u[i], price: parseFloat(e.target.value) || 0 }; setItemTypes(u); }} placeholder="Price" style={{ width: "100px" }} />
            {itemTypes.length > 1 && <button onClick={() => setItemTypes(itemTypes.filter((_, idx) => idx !== i))} className="btn-danger" style={{ fontSize: "12px", padding: "6px 10px" }}>Remove</button>}
          </div>
        ))}
        <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
          {itemTypes.length < 30 && <button onClick={() => setItemTypes([...itemTypes, { name: "", price: 0 }])} className="btn-secondary" style={{ fontSize: "13px" }}>+ Add Item</button>}
          <button onClick={saveItemTypes} disabled={savingItems} className="btn-primary" style={{ fontSize: "13px" }}>{savingItems ? "Saving..." : "Save Items"}</button>
        </div>
        {itemsMsg && <p style={{ marginTop: "8px", color: "#2e7d32", fontSize: "13px" }}>{itemsMsg}</p>}
      </div>
    </div>
  );
}
