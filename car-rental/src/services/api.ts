import { cars as mockCars } from "../data/cars";
import { extrasTotal } from "../data/extras";
import type { Booking, BookingStatus, CreateBookingPayload } from "../types/booking";
import type { Car, CarInput } from "../types/car";
import type { AuthTokens } from "../types/auth";
import { useAuthStore } from "../stores/authStore";

const configuredApiUrl = import.meta.env.VITE_API_URL ?? "";
const API_URL =
  configuredApiUrl && !configuredApiUrl.startsWith("http")
    ? `https://${configuredApiUrl}`
    : configuredApiUrl;
const MOCKS_ENABLED = import.meta.env.VITE_ENABLE_MOCKS === "true";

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

async function parseBody<T>(response: Response): Promise<T> {
  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }
  const text = await response.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken, setSession, clearSession } = useAuthStore.getState();
  if (!refreshToken) {
    return null;
  }
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        });
        if (!response.ok) {
          clearSession();
          return null;
        }
        const session = await parseBody<AuthTokens>(response);
        if (!session?.accessToken || !session.refreshToken) {
          clearSession();
          return null;
        }
        setSession(session);
        return session.accessToken;
      } catch {
        clearSession();
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function request<T>(path: string, init?: RequestInit, allowRefresh = true): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = useAuthStore.getState().accessToken;
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiRequestError(0, "NETWORK_ERROR", "Не удалось связаться с сервером");
  }

  if (
    response.status === 401 &&
    allowRefresh &&
    !path.startsWith("/api/v1/auth/") &&
    useAuthStore.getState().refreshToken
  ) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return request<T>(path, init, false);
    }
  }

  if (!response.ok) {
    let payload: { error?: string; code?: string } | undefined;
    try {
      payload = await parseBody<{ error?: string; code?: string }>(response);
    } catch {
      payload = undefined;
    }
    throw new ApiRequestError(
      response.status,
      payload?.code ?? "API_ERROR",
      payload?.error ?? `API request failed: ${response.status}`,
    );
  }

  return parseBody<T>(response);
}

function withMockFallback<T>(error: unknown, fallback: () => T): T {
  if (!MOCKS_ENABLED) {
    throw error;
  }
  console.warn("CarRental API is unavailable, using local demo data.", error);
  return fallback();
}

export interface CarFilters {
  q?: string;
  brand?: string;
  carClass?: string;
  transmission?: string;
  seats?: number;
  maxPrice?: number;
}

export async function getCars(filters: CarFilters = {}): Promise<Car[]> {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.brand) query.set("brand", filters.brand);
  if (filters.carClass) query.set("class", filters.carClass);
  if (filters.transmission) query.set("transmission", filters.transmission);
  if (filters.seats) query.set("seats", String(filters.seats));
  if (filters.maxPrice) query.set("maxPrice", String(filters.maxPrice));
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : "";

  try {
    const response = await request<{ items: Car[] }>(`/api/v1/cars${suffix}`);
    return response.items;
  } catch (error) {
    return withMockFallback(error, () => mockCars);
  }
}

export async function getCarById(id: number): Promise<Car | undefined> {
  try {
    return await request<Car>(`/api/v1/cars/${id}`);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) {
      return undefined;
    }
    return withMockFallback(error, () => mockCars.find((car) => car.id === id));
  }
}

export async function getCarAvailability(carId: number, from?: string, to?: string): Promise<string[]> {
  const query = new URLSearchParams();
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : "";
  try {
    const response = await request<{ bookedDates: string[] }>(
      `/api/v1/cars/${carId}/availability${suffix}`,
    );
    return response.bookedDates;
  } catch (error) {
    return withMockFallback(
      error,
      () => mockCars.find((car) => car.id === carId)?.blockedDates ?? [],
    );
  }
}

function readLocalBookings(): Booking[] {
  try {
    const saved = window.localStorage.getItem("carrental-bookings");
    return saved ? (JSON.parse(saved) as Booking[]) : [];
  } catch {
    return [];
  }
}

function writeLocalBookings(bookings: Booking[]): void {
  window.localStorage.setItem("carrental-bookings", JSON.stringify(bookings));
}

export async function getBookings(): Promise<Booking[]> {
  try {
    const response = await request<{ items: Booking[] }>("/api/v1/bookings");
    return response.items;
  } catch (error) {
    return withMockFallback(error, readLocalBookings);
  }
}

export async function saveBooking(payload: CreateBookingPayload): Promise<Booking> {
  try {
    return await request<Booking>("/api/v1/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } catch (error) {
    return withMockFallback(error, () => {
      const car = mockCars.find((item) => item.id === payload.carId);
      if (!car) {
        throw error;
      }
      const booking: Booking = {
        id: Date.now(),
        carId: car.id,
        carName: `${car.brand} ${car.model}`,
        startDate: payload.startDate,
        endDate: payload.endDate,
        total: car.pricePerDay * rentalDays(payload.startDate, payload.endDate) + extrasTotal(payload.extras),
        status: "pending",
        extras: payload.extras,
      };
      writeLocalBookings([...readLocalBookings(), booking]);
      return booking;
    });
  }
}

function rentalDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00`).getTime();
  const end = new Date(`${endDate}T00:00:00`).getTime();
  return end >= start ? Math.floor((end - start) / 86_400_000) + 1 : 0;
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
  return request<AuthTokens>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function register(payload: RegisterPayload): Promise<AuthTokens> {
  return request<AuthTokens>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function refreshSession(refreshToken: string): Promise<AuthTokens> {
  return request<AuthTokens>("/api/v1/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export async function logoutSession(refreshToken: string): Promise<void> {
  await request<void>("/api/v1/auth/logout", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export async function cancelBooking(bookingId: number): Promise<void> {
  try {
    await request<void>(`/api/v1/bookings/${bookingId}/cancel`, { method: "PATCH" });
  } catch (error) {
    if (!MOCKS_ENABLED) {
      throw error;
    }
  }
  if (MOCKS_ENABLED) {
    const bookings = readLocalBookings();
    if (!bookings.some((booking) => booking.id === bookingId)) {
      throw new ApiRequestError(404, "BOOKING_NOT_FOUND", "Бронирование не найдено");
    }
    writeLocalBookings(
      bookings.map((booking) =>
        booking.id === bookingId ? { ...booking, status: "cancelled" as const } : booking,
      ),
    );
  }
}

export async function getFavorites(): Promise<number[]> {
  try {
    const response = await request<{ items: number[] }>("/api/v1/favorites");
    return response.items;
  } catch (error) {
    return withMockFallback(error, () => {
      try {
        return JSON.parse(window.localStorage.getItem("carrental-favorites") ?? "[]") as number[];
      } catch {
        return [];
      }
    });
  }
}

export async function toggleFavorite(carId: number, favorite: boolean): Promise<void> {
  try {
    await request<void>(`/api/v1/favorites/${carId}`, {
      method: favorite ? "POST" : "DELETE",
    });
  } catch (error) {
    if (!MOCKS_ENABLED) {
      throw error;
    }
  }
  if (MOCKS_ENABLED) {
    let saved: number[] = [];
    try {
      saved = JSON.parse(window.localStorage.getItem("carrental-favorites") ?? "[]") as number[];
    } catch {
      saved = [];
    }
    const next = favorite
      ? [...new Set([...saved, carId])]
      : saved.filter((id) => id !== carId);
    window.localStorage.setItem("carrental-favorites", JSON.stringify(next));
  }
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
    const response = await request<{ items: CarReview[] }>(`/api/v1/cars/${carId}/reviews`);
    return response.items;
  } catch (error) {
    return withMockFallback(error, () => []);
  }
}

export async function createReview(input: {
  bookingId: number;
  rating: number;
  comment: string;
}): Promise<CarReview> {
  return request<CarReview>("/api/v1/reviews", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export interface AdminStats {
  revenue: number;
  activeBookings: number;
  totalCars: number;
}

export async function getAdminStats(): Promise<AdminStats> {
  return request<AdminStats>("/api/v1/admin/stats");
}

export async function getAdminBookings(): Promise<Booking[]> {
  const response = await request<{ items: Booking[] }>("/api/v1/admin/bookings");
  return response.items;
}

export async function updateBookingStatus(bookingId: number, status: BookingStatus): Promise<void> {
  await request<void>(`/api/v1/admin/bookings/${bookingId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function createCar(input: CarInput): Promise<Car> {
  return request<Car>("/api/v1/admin/cars", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateCar(carId: number, input: CarInput): Promise<Car> {
  return request<Car>(`/api/v1/admin/cars/${carId}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteCar(carId: number): Promise<void> {
  await request<void>(`/api/v1/admin/cars/${carId}`, { method: "DELETE" });
}
