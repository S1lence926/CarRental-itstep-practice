import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import AdminCarForm from "../components/AdminCarForm";
import EmptyState from "../components/EmptyState";
import StatusBadge from "../components/StatusBadge";
import {
  deleteCar,
  getAdminBookings,
  getAdminStats,
  getCars,
  updateBookingStatus,
} from "../services/api";
import type { BookingStatus } from "../types/booking";
import type { Car } from "../types/car";
import { formatDate, formatMoney } from "../utils/date";

type AdminTab = "overview" | "bookings" | "cars";
type EditingCar = Car | "new" | null;

const STATUSES: BookingStatus[] = ["pending", "confirmed", "active", "completed", "cancelled"];
const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: "Ожидает",
  confirmed: "Подтверждена",
  active: "Активна",
  completed: "Завершена",
  cancelled: "Отменена",
};

export default function AdminPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [editingCar, setEditingCar] = useState<EditingCar>(null);
  const [actionError, setActionError] = useState("");
  const stats = useQuery({ queryKey: ["admin-stats"], queryFn: getAdminStats });
  const bookings = useQuery({ queryKey: ["admin-bookings"], queryFn: getAdminBookings });
  const cars = useQuery({ queryKey: ["cars"], queryFn: () => getCars() });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: BookingStatus }) =>
      updateBookingStatus(id, status),
    onSuccess: async () => {
      setActionError("");
      await queryClient.invalidateQueries({ queryKey: ["admin-bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
    onError: () => setActionError("Не удалось изменить статус бронирования."),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCar,
    onSuccess: async () => {
      setActionError("");
      await queryClient.invalidateQueries({ queryKey: ["cars"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: () => setActionError("Не удалось удалить автомобиль. Возможно, на него есть бронирования."),
  });

  const handleDelete = (car: Car) => {
    if (window.confirm(`Удалить ${car.brand} ${car.model}?`)) {
      deleteMutation.mutate(car.id);
    }
  };

  const refreshCars = async () => {
    setEditingCar(null);
    await queryClient.invalidateQueries({ queryKey: ["cars"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
  };

  return (
    <section>
      <div className="page-heading">
        <div>
          <h1>Панель администратора</h1>
          <p>Управление парком и бронированиями</p>
        </div>
      </div>

      <div className="admin-tabs" role="tablist" aria-label="Разделы админки">
        <button type="button" role="tab" aria-selected={tab === "overview"} className={tab === "overview" ? "active" : ""} onClick={() => setTab("overview")}>Обзор</button>
        <button type="button" role="tab" aria-selected={tab === "bookings"} className={tab === "bookings" ? "active" : ""} onClick={() => setTab("bookings")}>Бронирования</button>
        <button type="button" role="tab" aria-selected={tab === "cars"} className={tab === "cars" ? "active" : ""} onClick={() => setTab("cars")}>Автомобили</button>
      </div>

      {actionError && <p className="error" role="alert">{actionError}</p>}

      {tab === "overview" && (
        <>
          {stats.isLoading && <EmptyState text="Загружаем статистику..." />}
          {stats.error && (
            <div className="error-block">
              <p>Не удалось загрузить статистику.</p>
              <button className="btn btn-secondary" type="button" onClick={() => void stats.refetch()}>Повторить</button>
            </div>
          )}
          {stats.data && (
            <div className="admin-stats">
              <article><span>Выручка</span><strong>{formatMoney(stats.data.revenue)}</strong></article>
              <article><span>Активные брони</span><strong>{stats.data.activeBookings}</strong></article>
              <article><span>Автомобилей в парке</span><strong>{stats.data.totalCars}</strong></article>
            </div>
          )}
          <div className="admin-note">
            <h2>Что можно сделать</h2>
            <p>В разделе «Бронирования» меняйте статусы: после завершения поездки пользователь сможет оставить отзыв.</p>
            <p>В разделе «Автомобили» добавляйте и редактируйте карточки парка.</p>
          </div>
        </>
      )}

      {tab === "bookings" && (
        <>
          {bookings.isLoading && <EmptyState text="Загружаем бронирования..." />}
          {bookings.error && (
            <div className="error-block">
              <p>Не удалось загрузить бронирования.</p>
              <button className="btn btn-secondary" type="button" onClick={() => void bookings.refetch()}>Повторить</button>
            </div>
          )}
          {bookings.data && bookings.data.length === 0 && <EmptyState text="Бронирований пока нет" />}
          {bookings.data && bookings.data.length > 0 && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>#</th><th>Автомобиль</th><th>Даты</th><th>Сумма</th><th>Статус</th><th>Изменить</th></tr></thead>
                <tbody>
                  {bookings.data.map((booking) => (
                    <tr key={booking.id}>
                      <td>{booking.id}</td>
                      <td>{booking.carName || `Авто #${booking.carId}`}</td>
                      <td>{formatDate(booking.startDate)} — {formatDate(booking.endDate)}</td>
                      <td>{formatMoney(booking.total)}</td>
                      <td><StatusBadge status={booking.status} /></td>
                      <td>
                        <select
                          className="filter status-select"
                          value={booking.status}
                          disabled={statusMutation.isPending}
                          onChange={(event) => statusMutation.mutate({ id: booking.id, status: event.target.value as BookingStatus })}
                        >
                          {STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === "cars" && (
        <>
          <div className="admin-toolbar">
            <button className="btn" type="button" onClick={() => setEditingCar("new")}>Добавить автомобиль</button>
          </div>
          {editingCar && (
            <AdminCarForm
              key={editingCar === "new" ? "new" : editingCar.id}
              car={editingCar === "new" ? undefined : editingCar}
              onSaved={() => void refreshCars()}
              onCancel={() => setEditingCar(null)}
            />
          )}
          {cars.isLoading && <EmptyState text="Загружаем автомобили..." />}
          {cars.error && (
            <div className="error-block">
              <p>Не удалось загрузить автомобили.</p>
              <button className="btn btn-secondary" type="button" onClick={() => void cars.refetch()}>Повторить</button>
            </div>
          )}
          {cars.data && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>Автомобиль</th><th>Класс</th><th>Цена</th><th>Доступность</th><th>Действия</th></tr></thead>
                <tbody>
                  {cars.data.map((car) => (
                    <tr key={car.id}>
                      <td>{car.brand} {car.model}</td>
                      <td>{car.carClass}</td>
                      <td>{formatMoney(car.pricePerDay)}</td>
                      <td>{car.available ? "Свободен" : "Занят"}</td>
                      <td className="admin-row-actions">
                        <button className="btn btn-secondary" type="button" onClick={() => setEditingCar(car)}>Редактировать</button>
                        <button className="btn btn-danger" type="button" disabled={deleteMutation.isPending} onClick={() => handleDelete(car)}>Удалить</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
