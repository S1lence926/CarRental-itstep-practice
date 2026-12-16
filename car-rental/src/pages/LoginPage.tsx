import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ApiRequestError, login } from "../services/api";
import { useAuthStore } from "../stores/authStore";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useAuthStore((state) => state.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const session = await login({ email, password });
      setSession(session);
      const state = location.state as { from?: string } | null;
      navigate(state?.from ?? "/my-bookings", { replace: true });
    } catch (requestError) {
      if (requestError instanceof ApiRequestError && requestError.code === "NETWORK_ERROR") {
        setError("Сервер недоступен. Проверьте, что backend запущен.");
      } else {
        setError("Не удалось войти. Проверьте адрес электронной почты и пароль.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <span className="brand-mark">C</span>
        <h1>Вход в аккаунт</h1>
        <p>Управляйте бронированиями и избранными автомобилями.</p>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
        <label>Пароль<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={loading}>{loading ? "Входим..." : "Войти"}</button>
        <p>Нет аккаунта? <Link to="/register">Зарегистрироваться</Link></p>
        <p className="auth-hint">Демо: admin@carrental.kz / admin12345 · alex@example.kz / demo12345</p>
      </form>
    </section>
  );
}
