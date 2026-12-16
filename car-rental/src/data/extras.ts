import type { BookingExtras } from "../types/booking";

export const EXTRA_PRICES: Record<keyof BookingExtras, number> = {
  childSeat: 1500,
  gps: 1000,
  insurance: 2500,
  fullTank: 2000,
};

export const EXTRA_LABELS: Record<keyof BookingExtras, string> = {
  childSeat: "Детское кресло",
  gps: "Навигатор GPS",
  insurance: "Расширенная страховка",
  fullTank: "Полный бак на старт",
};

export function extrasTotal(extras: BookingExtras): number {
  return (Object.keys(extras) as Array<keyof BookingExtras>).reduce(
    (sum, key) => sum + (extras[key] ? EXTRA_PRICES[key] : 0),
    0,
  );
}
