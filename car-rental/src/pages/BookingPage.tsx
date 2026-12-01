import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useSearchParams, useNavigate } from "react-router";
import { getCarById } from "../data/cars";
import { saveBooking } from "../services/api";
import type { BookingExtras } from "../types/booking";

const EXTRA_PRICES: Record<keyof BookingExtras, number> = {
  childSeat: 1500,
  gps: 1000,
  insurance: 2500,
  fullTank: 2000,
};

export default function BookingPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const carId = Number(searchParams.get("carId"));
  const car = getCarById(carId);
  const [startDate, setStartDate] = useState(searchParams.get("start") ?? "");
  const [endDate, setEndDate] = useState(searchParams.get("end") ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [extras, setExtras] = useState<BookingExtras>({
    childSeat: false,
    gps: false,
    insurance: true,
    fullTank: false,
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const days = useMemo(() => {
    if (!startDate || !endDate) return 0;
    const start = new Date(`${startDate}T00:00:00`).getTime();
    const end = new Date(`${endDate}T00:00:00`).getTime();
    return end >= start ? Math.floor((end - start) / 86_400_000) + 1 : 0;
  }, [endDate, startDate]);

  if (!car) {
    return (
      <section>
        <h1>Автомобиль не выбран</h1>
        <p>Перейдите в каталог и выберите автомобиль.</p>
      </section>
    );
  }

  const extrasTotal = (Object.keys(extras) as Array<keyof BookingExtras>)
    .reduce((sum, key) => sum + (extras[key] ? EXTRA_PRICES[key] : 0), 0);
  const rentalTotal = car.pricePerDay * days;
  const total = rentalTotal + extrasTotal;

  const toggleExtra = (key: keyof BookingExtras) => {
    setExtras((current) => ({ ...current, [key]: !current[key] }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!name.trim() || phone.replace(/\D/g, "").length < 10) {
      setError("Укажите имя и корректный номер телефона");
      return;
    }
    if (days < 1) {
      setError("Выберите корректный период аренды");
      return;
    }
    setSubmitting(true);
    await saveBooking({
      id: window.crypto.getRandomValues(new Uint32Array(1))[0],
      carId: car.id,
      carName: `${car.brand} ${car.model}`,
      startDate,
      endDate,
      total,
      status: "pending",
      extras,
    });
    setSubmitting(false);
    navigate("/my-bookings");
  };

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
          <h2>Контактные данные</h2>
          <label>
            Имя
            <input value={name} onChange={(event: ChangeEvent<HTMLInputElement>) => setName(event.target.value)} placeholder="Как к вам обращаться" />
          </label>
          <label>
            Телефон
            <input value={phone} onChange={(event: ChangeEvent<HTMLInputElement>) => setPhone(event.target.value)} placeholder="+7 700 000 00 00" />
          </label>

          <h2>Период аренды</h2>
          <div className="booking-dates">
            <label>
              Начало
              <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </label>
            <label>
              Конец
              <input type="date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} />
            </label>
          </div>

          <h2>Дополнительные опции</h2>
          <div className="extras-list">
            {([
              ["childSeat", "Детское кресло"],
              ["gps", "Навигатор GPS"],
              ["insurance", "Расширенная страховка"],
              ["fullTank", "Полный бак на старт"],
            ] as const).map(([key, label]) => (
              <label className="extra-option" key={key}>
                <input type="checkbox" checked={extras[key]} onChange={() => toggleExtra(key)} />
                <span>{label}</span>
                <strong>+{EXTRA_PRICES[key].toLocaleString("ru-RU")} ₸</strong>
              </label>
            ))}
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Оформляем..." : "Подтвердить бронирование"}
          </button>
        </form>

        <aside className="booking-summary">
          <h2>Расшифровка цены</h2>
          <div className="summary-row">
            <span>Аренда × {days || 0} суток</span>
            <strong>{rentalTotal.toLocaleString("ru-RU")} ₸</strong>
          </div>
          {(Object.keys(extras) as Array<keyof BookingExtras>)
            .filter((key) => extras[key])
            .map((key) => (
              <div className="summary-row" key={key}>
                <span>Доп. опция</span>
                <strong>{EXTRA_PRICES[key].toLocaleString("ru-RU")} ₸</strong>
              </div>
            ))}
          <div className="summary-total">
            <span>Итого</span>
            <strong>{total.toLocaleString("ru-RU")} ₸</strong>
          </div>
        </aside>
      </div>
    </section>
  );
}
