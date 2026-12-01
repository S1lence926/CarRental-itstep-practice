export type BookingStatus =
  | "pending"
  | "confirmed"
  | "active"
  | "completed"
  | "cancelled";

export interface BookingExtras {
  childSeat: boolean;
  gps: boolean;
  insurance: boolean;
  fullTank: boolean;
}

export interface Booking {
  id: number;
  carId: number;
  carName: string;
  startDate: string;
  endDate: string;
  total: number;
  status: BookingStatus;
  extras: BookingExtras;
}
