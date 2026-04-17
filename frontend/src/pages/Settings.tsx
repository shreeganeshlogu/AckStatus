import { useEffect, useState } from "react";
import api from "../api/client";
import type { ShopInfo } from "../types";

function EditableList({
  title,
  items,
  setItems,
  onSave,
  saving,
  message,
  minItems = 1,
  maxItems = 30,
}: {
  title: string;
  items: string[];
  setItems: (items: string[]) => void;
  onSave: () => void;
  saving: boolean;
  message: string;
  minItems?: number;
  maxItems?: number;
}) {
  return (
    <div className="card" style={{ marginBottom: "16px" }}>
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      {items.map((item, i) => (
        <div key={i} style={{ display: "flex", gap: "8px", marginBottom: "8px", alignItems: "center" }}>
          <span style={{ width: "30px", color: "#888", fontSize: "13px" }}>{i + 1}.</span>
          <input
            type="text"
            value={item}
            onChange={(e) => {
              const updated = [...items];
              updated[i] = e.target.value;
              setItems(updated);
            }}
            style={{ flex: 1 }}
          />
          {items.length > minItems && (
            <button
              onClick={() => setItems(items.filter((_, idx) => idx !== i))}
              className="btn-danger"
              style={{ padding: "6px 12px", fontSize: "13px" }}
            >
              Remove
            </button>
          )}
        </div>
      ))}
      <div style={{ display: "flex", gap: "12px", marginTop: "16px" }}>
        {items.length < maxItems && (
          <button
            onClick={() => setItems([...items, ""])}
            className="btn-secondary"
            style={{ fontSize: "13px" }}
          >
            + Add
          </button>
        )}
        <button
          onClick={onSave}
          disabled={saving}
          className="btn-primary"
          style={{ fontSize: "13px" }}
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
      {message && <p style={{ marginTop: "12px", color: "#2e7d32", fontSize: "13px" }}>{message}</p>}
    </div>
  );
}

export default function Settings() {
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const [itemTypes, setItemTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [savingSteps, setSavingSteps] = useState(false);
  const [stepsMessage, setStepsMessage] = useState("");

  const [savingItems, setSavingItems] = useState(false);
  const [itemsMessage, setItemsMessage] = useState("");

  useEffect(() => {
    api.get<ShopInfo>("/shop").then((res) => {
      setShop(res.data);
      setSteps(res.data.steps);
      setItemTypes(res.data.item_types);
      setLoading(false);
    });
  }, []);

  const saveSteps = async () => {
    setSavingSteps(true);
    setStepsMessage("");
    try {
      const res = await api.patch("/shop/steps", { steps });
      setStepsMessage(res.data.message);
    } catch (err: unknown) {
      setStepsMessage((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Failed to save");
    } finally {
      setSavingSteps(false);
    }
  };

  const saveItemTypes = async () => {
    setSavingItems(true);
    setItemsMessage("");
    try {
      const res = await api.patch("/shop/item-types", { item_types: itemTypes });
      setItemsMessage(res.data.message);
    } catch (err: unknown) {
      setItemsMessage((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Failed to save");
    } finally {
      setSavingItems(false);
    }
  };

  if (loading) return <p>Loading...</p>;
  if (!shop) return <p>Shop not found</p>;

  return (
    <div style={{ maxWidth: "600px", margin: "0 auto" }}>
      <div className="card" style={{ marginBottom: "16px" }}>
        <h2 style={{ marginTop: 0 }}>Shop Info</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 24px" }}>
          <div><span style={{ color: "#888", fontSize: "13px" }}>Name</span><br /><strong>{shop.name}</strong></div>
          <div><span style={{ color: "#888", fontSize: "13px" }}>Phone</span><br /><strong>{shop.phone || "-"}</strong></div>
          <div><span style={{ color: "#888", fontSize: "13px" }}>Address</span><br /><strong>{shop.address || "-"}</strong></div>
          <div><span style={{ color: "#888", fontSize: "13px" }}>OTP Required</span><br /><strong>{shop.otp_required ? "Yes" : "No"}</strong></div>
          <div><span style={{ color: "#888", fontSize: "13px" }}>Auto Archive</span><br /><strong>{shop.auto_archive_days} days</strong></div>
          {shop.telegram_bot_username && (
            <div><span style={{ color: "#888", fontSize: "13px" }}>Telegram Bot</span><br /><strong>@{shop.telegram_bot_username}</strong></div>
          )}
        </div>
      </div>

      <EditableList
        title="Workflow Steps"
        items={steps}
        setItems={setSteps}
        onSave={saveSteps}
        saving={savingSteps}
        message={stepsMessage}
        minItems={2}
        maxItems={10}
      />

      <EditableList
        title="Item Types"
        items={itemTypes}
        setItems={setItemTypes}
        onSave={saveItemTypes}
        saving={savingItems}
        message={itemsMessage}
        minItems={1}
        maxItems={30}
      />
    </div>
  );
}
