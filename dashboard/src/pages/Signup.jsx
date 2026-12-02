import AuthForm from "./AuthForm";
import { useAuth } from "../context/AuthContext";

export default function Signup() {
  const { signup } = useAuth();
  return <AuthForm mode="signup" onSubmit={({ name, email, password }) => signup(name, email, password)} />;
}
