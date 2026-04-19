import { useState, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import client from "../api/client";

const containerStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  minHeight: "100vh",
};

const cardStyle: React.CSSProperties = {
  backgroundColor: "#16213e",
  borderRadius: 12,
  padding: 40,
  width: 380,
  boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
};

const titleStyle: React.CSSProperties = {
  fontSize: 24,
  fontWeight: 700,
  marginBottom: 8,
  color: "#ffffff",
  textAlign: "center",
};

const subtitleStyle: React.CSSProperties = {
  fontSize: 14,
  color: "#8892b0",
  marginBottom: 32,
  textAlign: "center",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 13,
  color: "#8892b0",
  marginBottom: 6,
  fontWeight: 500,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 6,
  border: "1px solid #2a3a5c",
  backgroundColor: "#0f1a2e",
  color: "#e0e0e0",
  fontSize: 14,
  outline: "none",
  boxSizing: "border-box",
  marginBottom: 20,
};

const buttonStyle: React.CSSProperties = {
  width: "100%",
  padding: "12px 0",
  borderRadius: 6,
  border: "none",
  backgroundColor: "#1a73e8",
  color: "#ffffff",
  fontSize: 15,
  fontWeight: 600,
  cursor: "pointer",
};

const errorStyle: React.CSSProperties = {
  color: "#ff6b6b",
  fontSize: 13,
  textAlign: "center",
  marginBottom: 16,
};

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await client.post("/superadmin/login", { username, password });
      localStorage.setItem("superadmin_token", res.data.token);
      navigate("/", { replace: true });
    } catch (err: any) {
      setError(err.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={containerStyle}>
      <form style={cardStyle} onSubmit={handleSubmit}>
        <div style={titleStyle}>AckStatus</div>
        <div style={subtitleStyle}>Super Admin Panel</div>
        {error && <div style={errorStyle}>{error}</div>}
        <label style={labelStyle}>Username</label>
        <input
          style={inputStyle}
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          autoFocus
        />
        <label style={labelStyle}>Password</label>
        <input
          style={inputStyle}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button style={{ ...buttonStyle, opacity: loading ? 0.7 : 1 }} type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}
