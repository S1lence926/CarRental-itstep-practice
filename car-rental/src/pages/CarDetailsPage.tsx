import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import EmptyState from "../components/EmptyState";
import { FALLBACK_CAR_IMAGE } from "../data/cars";
import { getCarAvailability, getCarById, getCarReviews } from "../services/api";
import { formatMoney, rentalDays, todayISO } from "../utils/date";

function dateNumber(value: string): number {
  return new Date(`${value.slice(0, 10)}T00:00:00`).getTime();
}

export default function CarDetailsPage() {
  const { carId } = useParams();
  const navigate = useNavigate();
  const numericCarId = Number(carId);
  const carQuery = useQuery({
    queryKey: ["car", carId],
    queryFn: () => getCarById(numericCarId),
    enabled: Number.isFinite(numericCarId) && numericCarId > 0,
  });
  const car = carQuery.data;
  const availability = useQuery({
    queryKey: ["car-availability", carId],
    queryFn: () => getCarAvailability(numericCarId),
    enabled: Boolean(car),
  });
  const reviews = useQuery({
    queryKey: ["car-reviews", carId],
    queryFn: () => getCarReviews(numericCarId),
    enabled: Boolean(car),
  });
  const [activeCarId, setActiveCarId] = useState(carId);
  const [selectedImage, setSelectedImage] = useState(0);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const today = todayISO();

  // Reset the gallery and dates when navigating between cars without
  // remounting the page. Adjusting state during render is the React-
  // recommended alternative to a reset effect.
  if (activeCarId !== carId) {
    setActiveCarId(carId);
    setSelectedImage(0);
    setStartDate("");
    setEndDate("");
  }

  const days = rentalDays(startDate, endDate);
  const total = (car?.pricePerDay ?? 0) * days;
  const blockedDates = useMemo(
    () => new Set(availability.data ?? car?.blockedDates ?? []),
    [availability.data, car?.blockedDates],
  );

  const hasBlockedDate = useMemo(() => {
    if (!startDate || !endDate || days === 0) return false;
    for (let offset = 0; offset < days; offset += 1) {
      const day = new Date(`${startDate}T00:00:00`);
      day.setDate(day.getDate() + offset);
      const key = [
        day.getFullYear(),
        String(day.getMonth() + 1).padStart(2, "0"),
        String(day.getDate()).padStart(2, "0"),
      ].join("-");
      if (blockedDates.has(key)) return true;
    }
    return false;
  }, [blockedDates, days, endDate, startDate]);

  if (carQuery.isLoading) {
    return (
      <section>
        <EmptyState text="Загружаем автомобиль..." />
      </section>
    );
  }

  if (carQuery.error) {
    return (
      <section>
        <h1>Не удалось загрузить автомобиль</h1>
        <p>Проверьте соединение с backend и попробуйте ещё раз.</p>
        <Link to="/cars" className="btn">← Вернуться в каталог</Link>
      </section>
    );
  }

  if (!car) {
    return (
      <section>
        <h1>Автомобиль не найден</h1>
        <p>Похоже, машины с таким id нет в парке.</p>
        <Link to="/cars" className="btn">← Вернуться в каталог</Link>
      </section>
    );
  }

  const isPast = Boolean(startDate) && dateNumber(startDate) < dateNumber(today);
  const canBook = car.available && days > 0 && !hasBlockedDate && !isPast;

  return (
    <section className="details">
      <button className="btn btn-secondary" type="button" onClick={() => navigate(-1)}>← Назад</button>
      <div className="details-layout" style={{ marginTop: 16 }}>
        <div>
          <div className="gallery gallery-with-thumbs">
            <img
              src={car.images[selectedImage] ?? car.images[0] ?? FALLBACK_CAR_IMAGE}
              alt={`${car.brand} ${car.model}`}
              onError={(event) => {
                if (event.currentTarget.src !== FALLBACK_CAR_IMAGE) {
                  event.currentTarget.src = FALLBACK_CAR_IMAGE;
                }
              }}
            />
          </div>
          {car.images.length > 1 && (
            <div className="gallery-thumbs" aria-label="Фото автомобиля">
              {car.images.map((image, index) => (
                <button
                  type="button"
                  key={image}
                  className={index === selectedImage ? "active" : undefined}
                  onClick={() => setSelectedImage(index)}
                  aria-label={`Открыть фото ${index + 1}`}
                >
                  <img src={image} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}

          <div className="details-copy">
            <h2>Об автомобиле</h2>
            <p>{car.description}</p>
            <ul className="details-list">
              <li>Класс: {car.carClass}</li>
              <li>Год выпуска: {car.year}</li>
              <li>Коробка передач: {car.transmission}</li>
              <li>Топливо: {car.fuel}</li>
              <li>Количество мест: {car.seats}</li>
              <li>Рейтинг: ★ {car.rating} ({car.reviewCount})</li>
            </ul>
            <h3>Оборудование</h3>
            <div className="feature-list">
              {car.features.map((feature) => <span key={feature}>✓ {feature}</span>)}
            </div>
            <h3>Отзывы гостей</h3>
            {reviews.isLoading && <p className="muted">Загружаем отзывы...</p>}
            {!reviews.isLoading && (reviews.data?.length ?? 0) === 0 && (
              <p className="muted">Пока нет отзывов — станьте первым после поездки.</p>
            )}
            <div className="reviews-list">
              {(reviews.data ?? []).map((review) => (
                <article key={review.id}>
                  <strong>{"★".repeat(review.rating)}</strong>
                  <p>{review.comment}</p>
                </article>
              ))}
            </div>
          </div>
        </div>

        <aside className="details-panel rental-panel">
          <span className="card-class static">{car.carClass}</span>
          <h1>{car.brand} {car.model}</h1>
          <p className="card-price">
            <strong>{car.pricePerDay.toLocaleString("ru-RU")} ₸</strong>
            <span>/ сутки</span>
          </p>
          <div className="rental-dates">
            <label>
              Начало аренды
              <input type="date" value={startDate} min={today} onChange={(event) => setStartDate(event.target.value)} />
            </label>
            <label>
              Конец аренды
              <input type="date" value={endDate} min={startDate || today} onChange={(event) => setEndDate(event.target.value)} />
            </label>
          </div>
          {isPast && <p className="error">Дата начала не может быть в прошлом</p>}
          {hasBlockedDate && <p className="error">Выбранный период пересекается с занятыми датами</p>}
          {!car.available && <p className="error">Автомобиль сейчас недоступен для бронирования</p>}
          <div className="rental-summary">
            <span>{days > 0 ? `${days} ${days === 1 ? "сутки" : "суток"}` : "Выберите даты"}</span>
            <strong>{formatMoney(total)}</strong>
          </div>
          <Link
            to={canBook ? `/booking?carId=${car.id}&start=${startDate}&end=${endDate}` : "#"}
            className={`btn ${canBook ? "" : "btn-disabled"}`}
            aria-disabled={!canBook}
            onClick={(event) => { if (!canBook) event.preventDefault(); }}
          >
            Забронировать
          </Link>
          <p className="muted rental-note">Итоговую стоимость подтвердит сервер при создании брони.</p>
        </aside>
      </div>
    </section>
  );
}
