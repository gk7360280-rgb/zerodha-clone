import AuthForm from "./AuthForm";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  return <AuthForm mode="login" onSubmit={({ email, password }) => login(email, password)} />;
}
