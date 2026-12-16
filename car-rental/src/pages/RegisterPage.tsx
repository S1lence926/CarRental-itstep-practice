import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ApiRequestError, register } from "../services/api";
import { useAuthStore } from "../stores/authStore";

export default function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const session = await register({ fullName, email, phone, password });
      setSession(session);
      navigate("/my-bookings", { replace: true });
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        if (requestError.code === "EMAIL_EXISTS") {
          setError("Аккаунт с таким email уже существует. Войдите или используйте другой адрес.");
        } else if (requestError.code === "VALIDATION_ERROR") {
          setError("Проверьте данные: имя — 2–255 символов, корректный email, пароль — 8–72 символа, телефон — до 32 символов.");
        } else if (requestError.code === "NETWORK_ERROR") {
          setError("Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.");
        } else {
          setError(requestError.message);
        }
      } else {
        setError("Не удалось создать аккаунт. Попробуйте ещё раз.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <span className="brand-mark">C</span>
        <h1>Создать аккаунт</h1>
        <p>Бронируйте автомобили и управляйте поездками.</p>
        <label>Имя<input value={fullName} onChange={(event) => setFullName(event.target.value)} minLength={2} maxLength={255} required /></label>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={255} required /></label>
        <label>Телефон<input value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={32} placeholder="+7 700 000 00 00" /></label>
        <label>Пароль<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} maxLength={72} required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={loading}>{loading ? "Создаем..." : "Зарегистрироваться"}</button>
        <p>Уже есть аккаунт? <Link to="/login">Войти</Link></p>
      </form>
    </section>
  );
}
