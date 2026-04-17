import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import type { Order, OrderListResponse, OrderStats, ShopInfo } from "../types";
import { formatDate } from "../utils/format";

const STEP_COLORS = ["#e3f2fd", "#fff3e0", "#f3e5f5", "#e8f5e9", "#fce4ec", "#e0f7fa"];
const STEP_TEXT_COLORS = ["#1565c0", "#e65100", "#6a1b9a", "#2e7d32", "#c62828", "#00695c"];

export default function Dashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<OrderStats | null>(null);
  const [shop, setShop] = useState<ShopInfo | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState("active");
  const [stepFilter, setStepFilter] = useState<number | "">("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState("created_desc");
  const [showFilters, setShowFilters] = useState(false);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        status: statusFilter,
        page,
        per_page: 20,
        sort,
      };
      if (search) params.search = search;
      if (stepFilter !== "") params.step = stepFilter;
      if (dateFrom) params.created_from = new Date(dateFrom).toISOString();
      if (dateTo) params.created_to = new Date(dateTo + "T23:59:59").toISOString();
      const res = await api.get<OrderListResponse>("/orders", { params });
      setOrders(res.data.items);
      setTotal(res.data.total);
    } catch (err) {
      console.error("Failed to fetch orders", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await api.get<OrderStats>("/orders/stats");
      setStats(res.data);
    } catch (err) {
      console.error("Failed to fetch stats", err);
    }
  };

  useEffect(() => {
    fetchStats();
    api.get<ShopInfo>("/shop").then((res) => setShop(res.data));
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [page, search, statusFilter, stepFilter, dateFrom, dateTo, sort]);

  const handleStatsClick = (stepIdx: number) => {
    setStatusFilter("active");
    if (stepFilter === stepIdx) {
      setStepFilter("");
    } else {
      setStepFilter(stepIdx);
    }
    setPage(1);
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("active");
    setStepFilter("");
    setDateFrom("");
    setDateTo("");
    setSort("created_desc");
    setPage(1);
  };

  const hasActiveFilters = search || statusFilter !== "active" || stepFilter !== "" || dateFrom || dateTo || sort !== "created_desc";
  const now = new Date();

  return (
    <div>
      {/* Stats Cards */}
      {stats && (
        <div style={{ display: "flex", gap: "12px", marginBottom: "24px", flexWrap: "wrap" }}>
          {stats.steps.map((s, i) => (
            <div
              key={s.step}
              onClick={() => handleStatsClick(i)}
              style={{
                flex: "1 1 140px",
                background: stepFilter === i ? STEP_TEXT_COLORS[i % STEP_TEXT_COLORS.length] : STEP_COLORS[i % STEP_COLORS.length],
                borderRadius: "8px",
                padding: "16px",
                minWidth: "140px",
                cursor: "pointer",
                transition: "all 0.15s",
                border: stepFilter === i ? "2px solid transparent" : "2px solid transparent",
              }}
            >
              <div style={{
                fontSize: "28px",
                fontWeight: "bold",
                color: stepFilter === i ? "#fff" : STEP_TEXT_COLORS[i % STEP_TEXT_COLORS.length],
              }}>
                {s.count}
              </div>
              <div style={{
                fontSize: "13px",
                color: stepFilter === i ? "rgba(255,255,255,0.85)" : STEP_TEXT_COLORS[i % STEP_TEXT_COLORS.length],
                marginTop: "4px",
              }}>
                {s.step}
              </div>
            </div>
          ))}
          <div style={{
            flex: "1 1 140px",
            background: "#e8f5e9",
            borderRadius: "8px",
            padding: "16px",
            minWidth: "140px",
            borderLeft: "4px solid #2e7d32",
          }}>
            <div style={{ fontSize: "28px", fontWeight: "bold", color: "#2e7d32" }}>{stats.completed_today}</div>
            <div style={{ fontSize: "13px", color: "#2e7d32", marginTop: "4px" }}>Completed Today</div>
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
        <h2 style={{ margin: 0 }}>
          Orders ({total})
          {stepFilter !== "" && shop && (
            <span style={{ fontSize: "14px", fontWeight: "400", color: "#666", marginLeft: "8px" }}>
              — {shop.steps[stepFilter as number]}
            </span>
          )}
        </h2>
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="btn-outline"
            style={{ fontSize: "13px", padding: "8px 14px" }}
          >
            {showFilters ? "Hide Filters" : "Filters"}
            {hasActiveFilters && !showFilters && " *"}
          </button>
          <Link
            to="/orders/new"
            className="btn-primary"
            style={{ padding: "8px 16px", fontSize: "13px", textDecoration: "none", display: "inline-flex", alignItems: "center" }}
          >
            + New Order
          </Link>
        </div>
      </div>

      {/* Search + Filters */}
      <div style={{ marginBottom: "16px" }}>
        <input
          type="text"
          placeholder="Search by name or order code..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          style={{ width: "100%", maxWidth: "400px", padding: "10px 14px" }}
        />
      </div>

      {showFilters && (
        <div className="card" style={{ marginBottom: "16px", padding: "16px" }}>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "end" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", color: "#666", marginBottom: "4px" }}>Status</label>
              <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} style={{ width: "140px" }}>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "12px", color: "#666", marginBottom: "4px" }}>Step</label>
              <select
                value={stepFilter}
                onChange={(e) => { setStepFilter(e.target.value === "" ? "" : Number(e.target.value)); setPage(1); }}
                style={{ width: "160px" }}
              >
                <option value="">All Steps</option>
                {shop?.steps.map((s, i) => (
                  <option key={i} value={i}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "12px", color: "#666", marginBottom: "4px" }}>From</label>
              <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} style={{ width: "150px" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "12px", color: "#666", marginBottom: "4px" }}>To</label>
              <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} style={{ width: "150px" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "12px", color: "#666", marginBottom: "4px" }}>Sort</label>
              <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} style={{ width: "170px" }}>
                <option value="created_desc">Newest First</option>
                <option value="created_asc">Oldest First</option>
                <option value="estimated_asc">Due Soonest</option>
                <option value="estimated_desc">Due Latest</option>
              </select>
            </div>
            {hasActiveFilters && (
              <button onClick={clearFilters} className="btn-secondary" style={{ fontSize: "13px", padding: "8px 14px" }}>
                Clear All
              </button>
            )}
          </div>
        </div>
      )}

      {/* Orders Table */}
      {loading ? (
        <p style={{ color: "#666" }}>Loading...</p>
      ) : orders.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "48px" }}>
          <p style={{ fontSize: "16px", color: "#999", marginBottom: "8px" }}>No orders found</p>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="btn-secondary" style={{ fontSize: "13px" }}>Clear filters</button>
          )}
        </div>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Order Code</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Status</th>
                <th>Created</th>
                <th>Estimated</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const colorIdx = order.current_step % STEP_COLORS.length;
                const isOverdue = order.estimated_at && order.status === "active" && new Date(order.estimated_at) < now;
                return (
                  <tr key={order.id}>
                    <td>
                      <Link to={`/orders/${order.order_code}`} style={{ fontWeight: "600" }}>
                        {order.order_code}
                      </Link>
                    </td>
                    <td>{order.customer_name}</td>
                    <td style={{ color: "#666", fontSize: "13px" }}>{order.items_summary || order.items_note || "-"}</td>
                    <td>
                      <span className="badge" style={{
                        background: STEP_COLORS[colorIdx],
                        color: STEP_TEXT_COLORS[colorIdx],
                      }}>
                        {order.current_step_name} ({order.current_step + 1}/{order.total_steps})
                      </span>
                    </td>
                    <td style={{ color: "#888", fontSize: "13px" }}>{formatDate(order.created_at)}</td>
                    <td style={{ fontSize: "13px" }}>
                      {order.estimated_at ? (
                        <span style={{ color: isOverdue ? "#c62828" : "#888", fontWeight: isOverdue ? "600" : "400" }}>
                          {isOverdue && "OVERDUE — "}
                          {formatDate(order.estimated_at)}
                        </span>
                      ) : (
                        <span style={{ color: "#ccc" }}>-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {total > 20 && (
            <div style={{ display: "flex", gap: "8px", marginTop: "16px", justifyContent: "center", alignItems: "center" }}>
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-outline" style={{ padding: "6px 16px" }}>
                Prev
              </button>
              <span style={{ color: "#666", fontSize: "14px" }}>Page {page} of {Math.ceil(total / 20)}</span>
              <button disabled={page * 20 >= total} onClick={() => setPage(page + 1)} className="btn-outline" style={{ padding: "6px 16px" }}>
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
