export type CarClass = "эконом" | "SUV" | "премиум" | "электро";
export type Transmission = "автомат" | "механика";
export type FuelType = "бензин" | "дизель" | "гибрид" | "электро";

export interface Car {
  id: number;
  brand: string;
  model: string;
  carClass: CarClass;
  year: number;
  transmission: Transmission;
  fuel: FuelType;
  seats: number;
  pricePerDay: number;
  rating: number;
  reviewCount: number;
  available: boolean;
  description: string;
  images: string[];
  features: string[];
  blockedDates?: string[];
}

export type CarInput = Omit<Car, "id" | "blockedDates">;
