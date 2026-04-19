import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import api from "../api/client";

type Range = "today" | "week" | "month" | "quarter";

export default function Analytics() {
  const [range, setRange] = useState<Range>("month");
  const [ordersData, setOrdersData] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [itemsData, setItemsData] = useState<any[]>([]);
  const [hoursData, setHoursData] = useState<any[]>([]);
  const [agentsData, setAgentsData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get(`/analytics/orders?range=${range}`),
      api.get(`/analytics/revenue?range=${range}`),
      api.get(`/analytics/items?range=${range}`),
      api.get(`/analytics/hours?range=${range}`),
      api.get(`/analytics/agents?range=${range}`),
    ]).then(([orders, revenue, items, hours, agents]) => {
      setOrdersData(orders.data.data);
      setRevenueData(revenue.data.data);
      setItemsData(items.data.data);
      setHoursData(hours.data.data);
      setAgentsData(agents.data.data);
      setLoading(false);
    });
  }, [range]);

  const rangeBtn = (r: Range, label: string) => (
    <button
      onClick={() => setRange(r)}
      className={range === r ? "btn-primary" : "btn-outline"}
      style={{ fontSize: "12px", padding: "6px 14px" }}
    >
      {label}
    </button>
  );

  if (loading) return <p>Loading analytics...</p>;

  return (
    <div>
      <div className="page-header">
        <h2 style={{ margin: 0 }}>Analytics</h2>
        <div style={{ display: "flex", gap: "6px" }}>
          {rangeBtn("today", "Today")}
          {rangeBtn("week", "Week")}
          {rangeBtn("month", "Month")}
          {rangeBtn("quarter", "Quarter")}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
        {/* Orders Chart */}
        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: "15px" }}>Orders</h3>
          {ordersData.length === 0 ? <p style={{ color: "#999" }}>No data</p> : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={ordersData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#16213e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Revenue Chart */}
        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: "15px" }}>Revenue</h3>
          {revenueData.length === 0 ? <p style={{ color: "#999" }}>No data</p> : (
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="revenue" stroke="#2e7d32" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Popular Items */}
        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: "15px" }}>Popular Items</h3>
          {itemsData.length === 0 ? <p style={{ color: "#999" }}>No data</p> : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={itemsData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="item" type="category" tick={{ fontSize: 11 }} width={80} />
                <Tooltip />
                <Bar dataKey="count" fill="#1565c0" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Busiest Hours */}
        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: "15px" }}>Busiest Hours</h3>
          {hoursData.length === 0 ? <p style={{ color: "#999" }}>No data</p> : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={hoursData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="hour" tick={{ fontSize: 11 }} tickFormatter={(h) => `${h}:00`} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip labelFormatter={(h) => `${h}:00`} />
                <Bar dataKey="count" fill="#e65100" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Agent Activity */}
      <div className="card">
        <h3 style={{ marginTop: 0, fontSize: "15px" }}>Agent Activity</h3>
        {agentsData.length === 0 ? <p style={{ color: "#999" }}>No data</p> : (
          <table>
            <thead>
              <tr>
                <th>Agent</th>
                <th>Orders Created</th>
              </tr>
            </thead>
            <tbody>
              {agentsData.map((a: any) => (
                <tr key={a.agent}>
                  <td><strong>{a.agent}</strong></td>
                  <td>{a.orders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
