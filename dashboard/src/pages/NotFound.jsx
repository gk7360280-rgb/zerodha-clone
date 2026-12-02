import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="page empty">
      <h3>404 — Page not found</h3>
      <p className="muted">The page you are looking for does not exist.</p>
      <Link to="/" className="link">Back to dashboard</Link>
    </div>
  );
}
