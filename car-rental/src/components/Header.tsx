import { NavLink } from "react-router";
import { useAuthStore } from "../stores/authStore";

export default function Header() {
  const user = useAuthStore((state) => state.user);
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? "nav-link active" : "nav-link";

  return (
    <header className="header">
      <div className="header-inner">
        <NavLink to="/" className="brand" aria-label="CarRental — на главную">
          <span className="brand-mark">C</span>
          <span>CarRental</span>
        </NavLink>
        <nav className="main-nav" aria-label="Основная навигация">
          <NavLink to="/" end className={linkClass}>Главная</NavLink>
          <NavLink to="/cars" className={linkClass}>Каталог</NavLink>
          <NavLink to="/my-bookings" className={linkClass}>Мои бронирования</NavLink>
          <NavLink to="/about" className={linkClass}>О сервисе</NavLink>
        </nav>
        {user ? (
          <NavLink to="/my-bookings" className="header-account">
            <span className="account-avatar">{user.fullName.charAt(0).toUpperCase()}</span>
            <span>{user.fullName}</span>
          </NavLink>
        ) : (
          <NavLink to="/login" className="header-account">
            <span className="account-avatar">В</span>
            <span>Войти</span>
          </NavLink>
        )}
      </div>
    </header>
  );
}