import { useState, type FormEvent } from "react";
import { useLocation } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";
import { ApiRequestError, cancelBooking, createReview, getBookings } from "../services/api";
import { useAuthStore } from "../stores/authStore";
import type { Booking } from "../types/booking";
import { formatDate, formatMoney } from "../utils/date";

export default function MyBookingsPage() {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState(
    (location.state as { created?: boolean } | null)?.created
      ? "Бронирование создано. Мы свяжемся с вами для подтверждения."
      : "",
  );
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [reviewBooking, setReviewBooking] = useState<Booking | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const { data: bookings = [], isLoading, error, refetch } = useQuery({
    queryKey: ["bookings"],
    queryFn: getBookings,
  });

  const reviewMutation = useMutation({
    mutationFn: createReview,
    onSuccess: async (review) => {
      setReviewBooking(null);
      setComment("");
      setRating(5);
      setNotice("Спасибо за отзыв!");
      await queryClient.invalidateQueries({ queryKey: ["car-reviews", String(review.carId)] });
      await queryClient.invalidateQueries({ queryKey: ["car", String(review.carId)] });
      await queryClient.invalidateQueries({ queryKey: ["cars"] });
    },
    onError: (requestError) => {
      if (requestError instanceof ApiRequestError && requestError.code === "REVIEW_NOT_ALLOWED") {
        setActionError("Отзыв можно оставить только после завершения поездки.");
      } else if (requestError instanceof ApiRequestError && requestError.code === "REVIEW_EXISTS") {
        setActionError("Вы уже оставили отзыв об этой поездке.");
      } else {
        setActionError("Не удалось отправить отзыв. Попробуйте ещё раз.");
      }
    },
  });

  const handleCancel = async (bookingId: number) => {
    setActionError("");
    setNotice("");
    setCancellingId(bookingId);
    try {
      await cancelBooking(bookingId);
      setNotice("Бронирование отменено.");
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
    } catch {
      setActionError("Бронирование нельзя отменить. Обновите страницу и попробуйте ещё раз.");
    } finally {
      setCancellingId(null);
    }
  };

  const handleReviewSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reviewBooking) return;
    setActionError("");
    reviewMutation.mutate({ bookingId: reviewBooking.id, rating, comment });
  };

  if (isLoading) {
    return (
      <section>
        <h1>Мои бронирования</h1>
        <EmptyState text="Загружаем бронирования..." />
      </section>
    );
  }

  return (
    <section>
      <div className="page-heading">
        <div>
          <h1>Мои бронирования</h1>
          {user && <p>{user.fullName} · {user.email}</p>}
        </div>
      </div>
      {notice && <p className="notice" role="status">{notice}</p>}
      {actionError && <p className="error" role="alert">{actionError}</p>}
      {error && (
        <div className="error-block">
          <p>Не удалось загрузить бронирования.</p>
          <button className="btn btn-secondary" type="button" onClick={() => void refetch()}>
            Повторить
          </button>
        </div>
      )}
      {!error && bookings.length === 0 && (
        <EmptyState text="У вас пока нет бронирований" />
      )}
      {bookings.length > 0 && (
        <ul className="bookings-list">
          {bookings.map((booking) => (
            <li key={booking.id} className="booking-item">
              <div className="booking-info">
                <strong>{booking.carName || `Автомобиль #${booking.carId}`}</strong>
                <span>{formatDate(booking.startDate)} — {formatDate(booking.endDate)}</span>
                <span>{formatMoney(booking.total)}</span>
              </div>
              <StatusBadge status={booking.status} />
              <div className="booking-actions">
                {(booking.status === "pending" || booking.status === "confirmed") && (
                  <button
                    className="btn btn-secondary"
                    type="button"
                    disabled={cancellingId === booking.id}
                    onClick={() => void handleCancel(booking.id)}
                  >
                    {cancellingId === booking.id ? "Отменяем..." : "Отменить"}
                  </button>
                )}
                {booking.status === "completed" && (
                  <button
                    className="btn btn-secondary"
                    type="button"
                    onClick={() => {
                      setReviewBooking(booking);
                      setActionError("");
                    }}
                  >
                    Оставить отзыв
                  </button>
                )}
              </div>
              {reviewBooking?.id === booking.id && (
                <form className="review-form" onSubmit={handleReviewSubmit}>
                  <label>
                    Оценка
                    <select value={rating} onChange={(event) => setRating(Number(event.target.value))}>
                      {[5, 4, 3, 2, 1].map((value) => (
                        <option key={value} value={value}>{"★".repeat(value)}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Комментарий
                    <textarea
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                      maxLength={2000}
                      rows={3}
                      placeholder="Как прошла поездка?"
                    />
                  </label>
                  <div className="review-form-actions">
                    <button className="btn" type="submit" disabled={reviewMutation.isPending}>
                      {reviewMutation.isPending ? "Отправляем..." : "Отправить отзыв"}
                    </button>
                    <button className="btn btn-secondary" type="button" onClick={() => setReviewBooking(null)}>
                      Отмена
                    </button>
                  </div>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
