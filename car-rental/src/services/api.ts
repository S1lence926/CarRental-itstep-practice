import { cars } from "../data/cars";
import type { Booking } from "../types/booking";
import type { Car } from "../types/car";
import type { AuthTokens } from "../types/auth";
import { useAuthStore } from "../stores/authStore";

const API_URL = import.meta.env.VITE_API_URL ?? "";

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(useAuthStore.getState().accessToken
        ? { Authorization: `Bearer ${useAuthStore.getState().accessToken}` }
        : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const error = (await response.json()) as { error?: string; code?: string };
    throw new ApiRequestError(
      response.status,
      error.code ?? "API_ERROR",
      error.error ?? `API request failed: ${response.status}`,
    );
  }
  return response.json() as Promise<T>;
}

const delay = async (milliseconds = 180): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

export async function getCars(): Promise<Car[]> {
  try {
    const response = await fetchJson<{ items: Car[] }>("/api/v1/cars");
    return response.items;
  } catch {
    await delay();
  }
  return cars;
}

export async function getCarById(id: number): Promise<Car | undefined> {
  await delay();
  return cars.find((car) => car.id === id);
}

export async function getBookings(): Promise<Booking[]> {
  try {
    const response = await fetchJson<{ items: Booking[] }>("/api/v1/bookings");
    return response.items;
  } catch {
    // Local fallback keeps the MVP usable without a running backend.
  }
  await delay();
  const saved = window.localStorage.getItem("carrental-bookings");
  if (saved) {
    return JSON.parse(saved) as Booking[];
  }

  return [
    {
      id: 1,
      carId: 1,
      carName: "Toyota Camry",
      startDate: "2026-12-12",
      endDate: "2026-12-14",
      total: 36000,
      status: "active",
      extras: { childSeat: false, gps: true, insurance: true, fullTank: false },
    },
  ];
}

export async function saveBooking(booking: Booking): Promise<Booking> {
  try {
    return await fetchJson<Booking>("/api/v1/bookings", {
      method: "POST",
      body: JSON.stringify({
        carId: booking.carId,
        startDate: booking.startDate,
        endDate: booking.endDate,
        extras: booking.extras,
      }),
    });
  } catch {
    // Local fallback for standalone frontend development.
  }
  await delay();
  const bookings = await getBookings();
  const next = [...bookings, booking];
  window.localStorage.setItem("carrental-bookings", JSON.stringify(next));
  return booking;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}

export async function login(payload: LoginPayload): Promise<AuthTokens> {
  return fetchJson<AuthTokens>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function register(payload: RegisterPayload): Promise<{ user: AuthTokens["user"] }> {
  return fetchJson<{ user: AuthTokens["user"] }>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function refreshSession(refreshToken: string): Promise<AuthTokens> {
  return fetchJson<AuthTokens>("/api/v1/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export async function logoutSession(refreshToken: string): Promise<void> {
  await fetchJson<null>("/api/v1/auth/logout", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export async function cancelBooking(bookingId: number): Promise<void> {
  try {
    await fetchJson<null>(`/api/v1/bookings/${bookingId}/cancel`, {
      method: "PATCH",
    });
  } catch {
    const saved = window.localStorage.getItem("carrental-bookings");
    if (!saved) {
      throw new Error("BOOKING_NOT_FOUND");
    }
    const bookings = JSON.parse(saved) as Booking[];
    const next = bookings.map((booking) =>
      booking.id === bookingId ? { ...booking, status: "cancelled" as const } : booking,
    );
    window.localStorage.setItem("carrental-bookings", JSON.stringify(next));
  }
}

export async function toggleFavorite(carId: number, favorite: boolean): Promise<void> {
  const key = "carrental-favorites";
  const saved = JSON.parse(window.localStorage.getItem(key) ?? "[]") as number[];
  const next = favorite
    ? [...new Set([...saved, carId])]
    : saved.filter((id) => id !== carId);
  window.localStorage.setItem(key, JSON.stringify(next));

  await fetchJson<null>(`/api/v1/favorites/${carId}`, {
    method: favorite ? "POST" : "DELETE",
  });
}

export interface CarReview {
  id: number;
  bookingId: number;
  carId: number;
  rating: number;
  comment: string;
}

export async function getCarReviews(carId: number): Promise<CarReview[]> {
  try {
    const response = await fetchJson<{ items: CarReview[] }>(`/api/v1/cars/${carId}/reviews`);
    return response.items;
  } catch {
    return [
      { id: 1, bookingId: 1, carId, rating: 5, comment: "Отличный автомобиль и быстрая выдача." },
    ];
  }
}
