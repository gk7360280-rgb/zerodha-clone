import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

export default function AuthForm({ mode, onSubmit }) {
  const isSignup = mode === "signup";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (isSignup && form.name.trim().length < 2) return setError("Please enter your name.");
    if (form.password.length < 6) return setError("Password must be at least 6 characters.");
    setBusy(true);
    try {
      await onSubmit(form);
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit} noValidate>
        <svg className="auth-logo" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M4 26 L14 6 L20 18 Z" fill="#387ed1" />
          <path d="M14 26 L22 10 L28 26 Z" fill="#ff5722" />
        </svg>
        <h1>{isSignup ? "Open a free demat account" : "Login to Kite"}</h1>
        {isSignup && (
          <input name="name" placeholder="Full name" value={form.name} onChange={update} autoComplete="name" required />
        )}
        <input name="email" type="email" placeholder="Email" value={form.email} onChange={update} autoComplete="email" required />
        <input
          name="password"
          type="password"
          placeholder="Password"
          value={form.password}
          onChange={update}
          autoComplete={isSignup ? "new-password" : "current-password"}
          required
        />
        {error && <p className="error small" role="alert">{error}</p>}
        <button className="btn btn-orange full" disabled={busy}>{busy ? "Please wait…" : isSignup ? "Sign up" : "Login"}</button>
        <p className="muted small center">
          {isSignup ? (
            <>Already have an account? <Link to="/login">Login</Link></>
          ) : (
            <>Don&apos;t have an account? <Link to="/signup">Sign up now</Link></>
          )}
        </p>
        {isSignup && <p className="muted tiny center">New accounts get ₹1,00,000 virtual cash and a demo portfolio.</p>}
      </form>
    </div>
  );
}
