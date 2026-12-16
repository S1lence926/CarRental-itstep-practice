import type { BookingStatus } from "../types/booking";

const labels: Record<BookingStatus, string> = {
  pending: "Ожидает",
  confirmed: "Подтверждена",
  active: "Активна",
  completed: "Завершена",
  cancelled: "Отменена",
};

export default function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className={`badge badge-${status}`}>
      {labels[status]}
    </span>
  );
}