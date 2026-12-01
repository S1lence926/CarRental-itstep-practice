import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cancelBooking, getBookings, logoutSession } from "../services/api";
import { useAuthStore } from "../stores/authStore";
import { useState } from "react";
import { useNavigate } from "react-router";

export default function MyBookingsPage() {
  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const clearSession = useAuthStore((state) => state.clearSession);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [actionError, setActionError] = useState("");
  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["bookings"],
    queryFn: getBookings,
  });

  if (isLoading) {
    return (
      <section>
        <h1>Мои бронирования</h1>
        <EmptyState text="Загружаем бронирования..." />
      </section>
    );
  }

  const handleCancel = async (bookingId: number) => {
    setActionError("");
    try {
      await cancelBooking(bookingId);
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
    } catch {
      setActionError("Бронирование нельзя отменить.");
    }
  };

  const handleLogout = async () => {
    if (refreshToken) {
      try {
        await logoutSession(refreshToken);
      } catch {
        // Clear the local session even if the API is unavailable.
      }
    }
    clearSession();
    navigate("/login", { replace: true });
  };

  return (
    <section>
      <div className="page-heading">
        <div>
          <h1>Мои бронирования</h1>
          {user && <p>{user.fullName} · {user.email}</p>}
        </div>
        <button className="btn btn-secondary" type="button" onClick={handleLogout}>Выйти</button>
      </div>
      {actionError && <p className="error" role="alert">{actionError}</p>}
      {bookings.length === 0 ? (
        <EmptyState text="У вас пока нет бронирований" />
      ) : (
        <ul className="bookings-list">
          {bookings.map((b) => (
            <li key={b.id} className="booking-item">
              <strong>{b.carName}</strong> · {b.startDate} — {b.endDate} ·{" "}
              {b.total.toLocaleString("ru-RU")} ₸ <StatusBadge status={b.status} />
              {(b.status === "pending" || b.status === "confirmed") && (
                <button className="btn btn-secondary" type="button" onClick={() => handleCancel(b.id)}>
                  Отменить
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}