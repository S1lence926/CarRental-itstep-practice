import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { register } from "../services/api";

export default function RegisterPage() {
  const navigate = useNavigate();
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
      await register({ fullName, email, phone, password });
      navigate("/login", { replace: true });
    } catch {
      setError("Не удалось создать аккаунт.");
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
        <label>Имя<input value={fullName} onChange={(event) => setFullName(event.target.value)} minLength={2} required /></label>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Телефон<input value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
        <label>Пароль<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={loading}>{loading ? "Создаем..." : "Зарегистрироваться"}</button>
        <p>Уже есть аккаунт? <Link to="/login">Войти</Link></p>
      </form>
    </section>
  );
}
