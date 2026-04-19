import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import type { CustomerInfo } from "../types";
import { formatDate } from "../utils/format";

export default function Customers() {
  const [customers, setCustomers] = useState<CustomerInfo[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params: Record<string, string | number> = { page, per_page: 20 };
    if (search) params.search = search;
    api.get("/customers", { params }).then((res) => {
      setCustomers(res.data.items);
      setTotal(res.data.total);
      setLoading(false);
    });
  }, [page, search]);

  return (
    <div>
      <div className="page-header">
        <h2 style={{ margin: 0 }}>Customers ({total})</h2>
      </div>

      <input
        type="text"
        placeholder="Search by name..."
        value={search}
        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        style={{ maxWidth: "400px", width: "100%", marginBottom: "16px" }}
      />

      {loading ? <p>Loading...</p> : customers.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "48px", color: "#999" }}>No customers found</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Orders</th>
              <th>Last Order</th>
              <th>Telegram</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td><Link to={`/customers/${c.id}`} style={{ fontWeight: "600" }}>{c.name}</Link></td>
                <td style={{ color: "#666" }}>{c.phone || "****"}</td>
                <td>{c.total_orders}</td>
                <td style={{ color: "#888", fontSize: "13px" }}>{c.last_order_at ? formatDate(c.last_order_at) : "-"}</td>
                <td>{c.telegram_chat_id ? <span className="badge" style={{ background: "#e3f2fd", color: "#1565c0" }}>Connected</span> : <span style={{ color: "#ccc" }}>-</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
