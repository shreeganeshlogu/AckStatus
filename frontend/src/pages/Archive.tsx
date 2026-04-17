import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import type { Order, OrderListResponse } from "../types";
import { formatDate } from "../utils/format";

export default function Archive() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("completed");
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { status: statusFilter, page, per_page: 20 };
      if (search) params.search = search;
      const res = await api.get<OrderListResponse>("/orders", { params });
      setOrders(res.data.items);
      setTotal(res.data.total);
    } catch (err) {
      console.error("Failed to fetch orders", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [page, search, statusFilter]);

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Archive ({total})</h2>
      <div style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
        <input
          type="text"
          placeholder="Search by order code..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          style={{ padding: "10px", border: "1px solid #ddd", borderRadius: "4px", width: "300px" }}
        />
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          style={{ padding: "10px", border: "1px solid #ddd", borderRadius: "4px" }}
        >
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : orders.length === 0 ? (
        <p style={{ color: "#666" }}>No orders found</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff", borderRadius: "8px", overflow: "hidden" }}>
          <thead>
            <tr style={{ background: "#16213e", color: "#fff" }}>
              <th style={{ padding: "12px", textAlign: "left" }}>Order Code</th>
              <th style={{ padding: "12px", textAlign: "left" }}>Customer</th>
              <th style={{ padding: "12px", textAlign: "left" }}>Status</th>
              <th style={{ padding: "12px", textAlign: "left" }}>Created</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: "12px" }}>
                  <Link to={`/orders/${order.order_code}`} style={{ color: "#16213e", fontWeight: "bold" }}>
                    {order.order_code}
                  </Link>
                </td>
                <td style={{ padding: "12px" }}>{order.customer_name}</td>
                <td style={{ padding: "12px" }}>
                  <span style={{
                    padding: "4px 12px",
                    borderRadius: "12px",
                    fontSize: "13px",
                    background: order.status === "completed" ? "#e3f2fd" : "#f5f5f5",
                    color: order.status === "completed" ? "#1565c0" : "#666",
                  }}>
                    {order.status}
                  </span>
                </td>
                <td style={{ padding: "12px", color: "#666", fontSize: "13px" }}>{formatDate(order.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {total > 20 && (
        <div style={{ display: "flex", gap: "8px", marginTop: "16px", justifyContent: "center" }}>
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
          <span>Page {page}</span>
          <button disabled={page * 20 >= total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
