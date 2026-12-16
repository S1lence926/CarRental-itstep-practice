import { useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import EmptyState from "../components/EmptyState";
import { FALLBACK_CAR_IMAGE } from "../data/cars";
import { EXTRA_LABELS, EXTRA_PRICES, extrasTotal } from "../data/extras";
import { ApiRequestError, getCarById, saveBooking } from "../services/api";
import { useAuthStore } from "../stores/authStore";
import type { BookingExtras } from "../types/booking";
import { formatMoney, rentalDays, todayISO } from "../utils/date";

export default function BookingPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const carId = Number(searchParams.get("carId"));
  const carQuery = useQuery({
    queryKey: ["car", String(carId)],
    queryFn: () => getCarById(carId),
    enabled: Number.isFinite(carId) && carId > 0,
  });
  const car = carQuery.data;
  const [startDate, setStartDate] = useState(searchParams.get("start") ?? "");
  const [endDate, setEndDate] = useState(searchParams.get("end") ?? "");
  const [extras, setExtras] = useState<BookingExtras>({
    childSeat: false,
    gps: false,
    insurance: true,
    fullTank: false,
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const today = todayISO();

  const days = useMemo(() => rentalDays(startDate, endDate), [endDate, startDate]);
  const rentalTotal = (car?.pricePerDay ?? 0) * days;
  const total = rentalTotal + extrasTotal(extras);

  const toggleExtra = (key: keyof BookingExtras) => {
    setExtras((current) => ({ ...current, [key]: !current[key] }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!accessToken) {
      setError("Войдите в аккаунт, чтобы оформить бронирование.");
      return;
    }
    if (!car) {
      setError("Автомобиль не найден.");
      return;
    }
    if (days < 1) {
      setError("Выберите корректный период аренды.");
      return;
    }
    if (startDate < today) {
      setError("Дата начала не может быть в прошлом.");
      return;
    }
    if (days > 30) {
      setError("Максимальный срок аренды — 30 суток.");
      return;
    }
    setSubmitting(true);
    try {
      await saveBooking({ carId: car.id, startDate, endDate, extras });
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["car-availability", String(car.id)] });
      navigate("/my-bookings", { replace: true, state: { created: true } });
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        const messages: Record<string, string> = {
          DATE_OVERLAP: "Эти даты уже заняты. Выберите другой период.",
          CAR_UNAVAILABLE: "Автомобиль недоступен для бронирования.",
          START_DATE_IN_PAST: "Дата начала не может быть в прошлом.",
          RENTAL_TOO_LONG: "Максимальный срок аренды — 30 суток.",
          INVALID_DATE_RANGE: "Проверьте даты начала и окончания аренды.",
          NETWORK_ERROR: "Не удалось связаться с сервером. Попробуйте ещё раз.",
        };
        setError(messages[requestError.code] ?? requestError.message);
      } else {
        setError("Не удалось создать бронирование. Попробуйте ещё раз.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (carQuery.isLoading) {
    return <section><EmptyState text="Загружаем автомобиль..." /></section>;
  }

  if (carQuery.error) {
    return (
      <section>
        <h1>Не удалось загрузить автомобиль</h1>
        <p>Проверьте соединение с backend и попробуйте ещё раз.</p>
        <Link to="/cars" className="btn">В каталог</Link>
      </section>
    );
  }

  if (!car) {
    return (
      <section>
        <h1>Автомобиль не выбран</h1>
        <p>Перейдите в каталог и выберите автомобиль.</p>
        <Link to="/cars" className="btn">В каталог</Link>
      </section>
    );
  }

  return (
    <section>
      <div className="page-heading">
        <div>
          <h1>Оформление бронирования</h1>
          <p>{car.brand} {car.model} · {car.pricePerDay.toLocaleString("ru-RU")} ₸ / сутки</p>
        </div>
      </div>
      <div className="booking-layout">
        <form className="booking-form booking-panel" onSubmit={handleSubmit}>
          <div className="booking-car">
            <img
              src={car.images[0] ?? FALLBACK_CAR_IMAGE}
              alt={`${car.brand} ${car.model}`}
              onError={(event) => {
                if (event.currentTarget.src !== FALLBACK_CAR_IMAGE) {
                  event.currentTarget.src = FALLBACK_CAR_IMAGE;
                }
              }}
            />
            <div>
              <strong>{car.brand} {car.model}</strong>
              <span>{car.year} · {car.transmission} · {car.seats} мест</span>
            </div>
          </div>

          {!accessToken && (
            <div className="auth-callout">
              <p>Чтобы оформить бронирование, войдите в аккаунт.</p>
              <Link
                to="/login"
                state={{ from: `${location.pathname}${location.search}` }}
                className="btn"
              >
                Войти
              </Link>
            </div>
          )}

          {user && (
            <p className="muted">
              Бронирование для {user.fullName} · {user.email}
            </p>
          )}

          <h2>Период аренды</h2>
          <div className="booking-dates">
            <label>
              Начало
              <input type="date" value={startDate} min={today} onChange={(event) => setStartDate(event.target.value)} />
            </label>
            <label>
              Конец
              <input type="date" value={endDate} min={startDate || today} onChange={(event) => setEndDate(event.target.value)} />
            </label>
          </div>
          {!car.available && <p className="error">Автомобиль сейчас недоступен для бронирования.</p>}

          <h2>Дополнительные опции</h2>
          <div className="extras-list">
            {(Object.keys(EXTRA_PRICES) as Array<keyof BookingExtras>).map((key) => (
              <label className="extra-option" key={key}>
                <input type="checkbox" checked={extras[key]} onChange={() => toggleExtra(key)} />
                <span>{EXTRA_LABELS[key]}</span>
                <strong>+{EXTRA_PRICES[key].toLocaleString("ru-RU")} ₸</strong>
              </label>
            ))}
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn" type="submit" disabled={submitting || !accessToken || !car.available || days < 1 || startDate < today}>
            {submitting ? "Оформляем..." : "Подтвердить бронирование"}
          </button>
        </form>

        <aside className="booking-summary">
          <h2>Расшифровка цены</h2>
          <div className="summary-row">
            <span>Аренда × {days || 0} суток</span>
            <strong>{formatMoney(rentalTotal)}</strong>
          </div>
          {(Object.keys(extras) as Array<keyof BookingExtras>)
            .filter((key) => extras[key])
            .map((key) => (
              <div className="summary-row" key={key}>
                <span>{EXTRA_LABELS[key]}</span>
                <strong>{formatMoney(EXTRA_PRICES[key])}</strong>
              </div>
            ))}
          <div className="summary-total">
            <span>Итого</span>
            <strong>{formatMoney(total)}</strong>
          </div>
          <p className="muted">Бесплатная отмена до выдачи автомобиля.</p>
        </aside>
      </div>
    </section>
  );
}
