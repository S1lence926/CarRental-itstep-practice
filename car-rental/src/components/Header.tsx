import { NavLink, useNavigate } from "react-router";
import { logoutSession } from "../services/api";
import { useAuthStore } from "../stores/authStore";

type HeaderProps = {
  isDarkTheme: boolean;
  onToggleTheme: () => void;
};

export default function Header({ isDarkTheme, onToggleTheme }: HeaderProps) {
  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const clearSession = useAuthStore((state) => state.clearSession);
  const navigate = useNavigate();
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? "nav-link active" : "nav-link";

  const handleLogout = async () => {
    if (refreshToken) {
      try {
        await logoutSession(refreshToken);
      } catch {
        // Local logout must still work when the API is offline.
      }
    }
    clearSession();
    navigate("/", { replace: true });
  };

  return (
    <header className="header">
      <div className="header-inner">
        <NavLink to="/" className="brand" aria-label="CarRental — на главную">
          <span className="brand-mark">C</span>
          <span>CarRental</span>
        </NavLink>
        <nav className="main-nav" aria-label="Основная навигация">
          <NavLink to="/" end className={(state) => `${linkClass(state)} nav-home`}>Главная</NavLink>
          <NavLink to="/cars" className={linkClass}>Каталог</NavLink>
          <NavLink to="/my-bookings" className={linkClass}>Мои бронирования</NavLink>
          <NavLink to="/favorites" className={linkClass}>Избранное</NavLink>
          {user?.role === "admin" && <NavLink to="/admin" className={linkClass}>Админка</NavLink>}
          <NavLink to="/about" className={(state) => `${linkClass(state)} nav-about`}>О сервисе</NavLink>
        </nav>
        <div className="header-actions">
          <button
            className="theme-toggle"
            type="button"
            aria-label={isDarkTheme ? "Переключить на светлую тему" : "Переключить на тёмную тему"}
            aria-pressed={isDarkTheme}
            title={isDarkTheme ? "Светлая тема" : "Тёмная тема"}
            onClick={onToggleTheme}
          >
            <span aria-hidden="true">{isDarkTheme ? "☀" : "☾"}</span>
          </button>
          {user ? (
            <div className="header-account">
              <NavLink to="/my-bookings" className="header-account-link">
                <span className="account-avatar">{user.fullName.charAt(0).toUpperCase()}</span>
                <span>{user.fullName}</span>
              </NavLink>
              <button className="header-logout" type="button" onClick={() => void handleLogout()}>
                Выйти
              </button>
            </div>
          ) : (
            <NavLink to="/login" className="header-login">
              Войти
            </NavLink>
          )}
        </div>
      </div>
    </header>
  );
}
