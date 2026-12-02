import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useMarket } from "../context/MarketContext";
import { fmt, fmtPct, tone } from "../utils/format";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/orders", label: "Orders" },
  { to: "/holdings", label: "Holdings" },
  { to: "/positions", label: "Positions" },
  { to: "/funds", label: "Funds" },
];

export default function TopBar() {
  const { user, logout } = useAuth();
  const { indices, status } = useMarket();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (e) => menuRef.current && !menuRef.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const initials = (user?.name || "U").split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

  return (
    <header className="topbar">
      <div className="indices">
        {indices.slice(0, 2).map((i) => (
          <div className="index" key={i.symbol}>
            <span className="index-name">{i.symbol}</span>
            <span className={`index-price ${tone(i.change)}`}>{fmt(i.price)}</span>
            <span className="index-change">{fmtPct(i.changePercent)}</span>
          </div>
        ))}
        {status && <span className={`market-pill ${status.isOpen ? "open" : ""}`}>{status.label}</span>}
      </div>

      <div className="topbar-right">
        <svg className="logo" viewBox="0 0 32 32" aria-label="Kite logo">
          <path d="M4 26 L14 6 L20 18 Z" fill="#387ed1" />
          <path d="M14 26 L22 10 L28 26 Z" fill="#ff5722" />
        </svg>
        <nav className="menu">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? "active" : "")}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="profile" ref={menuRef}>
          <button className="profile-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu">
            <span className="avatar">{initials}</span>
            <span className="username">{user?.name}</span>
          </button>
          {open && (
            <div className="profile-menu" role="menu">
              <div className="profile-head">
                <strong>{user?.name}</strong>
                <small>{user?.email}</small>
              </div>
              <button role="menuitem" onClick={() => { setOpen(false); navigate("/funds"); }}>Funds</button>
              <button role="menuitem" onClick={logout}>Logout</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
