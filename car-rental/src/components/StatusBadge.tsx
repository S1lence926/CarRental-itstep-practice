import type { BookingStatus } from "../types/booking";
import type { CSSProperties } from "react";

const STYLES: Record<BookingStatus, CSSProperties> = {
  active: { background: "#dcfce7", color: "#166534" },
  completed: { background: "#f1f5f9", color: "#475569" },
  pending: { background: "#fef3c7", color: "#92400e" },
  confirmed: { background: "#dbeafe", color: "#1e40af" },
  cancelled: { background: "#fee2e2", color: "#991b1b" },
};

const labels: Record<BookingStatus, string> = {
  pending: "Ожидает",
  confirmed: "Подтверждена",
  active: "Активна",
  completed: "Завершена",
  cancelled: "Отменена",
};

export default function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className="badge" style={STYLES[status]}>
      {labels[status]}
    </span>
  );
}