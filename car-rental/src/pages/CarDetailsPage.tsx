import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { getCarById } from "../data/cars";
import { useQuery } from "@tanstack/react-query";
import { getCarReviews } from "../services/api";

function toDateNumber(value: string): number {
  return new Date(`${value}T00:00:00`).getTime();
}

export default function CarDetailsPage() {
  const { carId } = useParams();
  const navigate = useNavigate();
  const car = carId ? getCarById(Number(carId)) : undefined;
  const { data: reviews = [] } = useQuery({
    queryKey: ["car-reviews", carId],
    queryFn: () => getCarReviews(Number(carId)),
    enabled: Boolean(carId),
  });
  const [selectedImage, setSelectedImage] = useState(0);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const rentalDays = useMemo(() => {
    if (!startDate || !endDate) return 0;
    const difference = toDateNumber(endDate) - toDateNumber(startDate);
    return difference >= 0 ? Math.floor(difference / 86_400_000) + 1 : 0;
  }, [endDate, startDate]);

  const hasBlockedDate = useMemo(() => {
    if (!car || !startDate || !endDate || rentalDays === 0) return false;
    const start = toDateNumber(startDate);
    const end = toDateNumber(endDate);
    return car.blockedDates.some((date) => {
      const blocked = toDateNumber(date);
      return blocked >= start && blocked <= end;
    });
  }, [car, endDate, rentalDays, startDate]);

  if (!car) {
    return (
      <section>
        <h1>Автомобиль не найден</h1>
        <p>Похоже, машины с таким id нет в парке.</p>
        <Link to="/cars" className="btn">← Вернуться в каталог</Link>
      </section>
    );
  }

  const total = car.pricePerDay * rentalDays;
  const canBook = car.available && rentalDays > 0 && !hasBlockedDate;

  return (
    <section className="details">
      <button className="btn btn-secondary" type="button" onClick={() => navigate(-1)}>← Назад</button>
      <div className="details-layout" style={{ marginTop: 16 }}>
        <div>
          <div className="gallery gallery-with-thumbs">
            <img src={car.images[selectedImage] ?? car.images[0]} alt={`${car.brand} ${car.model}`} />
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
                  <img src={image} alt="" />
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
            <div className="reviews-list">
              {reviews.map((review) => (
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
              <input type="date" value={startDate} min="2026-12-01" onChange={(event) => setStartDate(event.target.value)} />
            </label>
            <label>
              Конец аренды
              <input type="date" value={endDate} min={startDate || "2026-12-01"} onChange={(event) => setEndDate(event.target.value)} />
            </label>
          </div>
          {hasBlockedDate && <p className="error">Выбранный период пересекается с занятыми датами</p>}
          {!car.available && <p className="error">Автомобиль сейчас недоступен для бронирования</p>}
          <div className="rental-summary">
            <span>{rentalDays > 0 ? `${rentalDays} ${rentalDays === 1 ? "сутки" : "суток"}` : "Выберите даты"}</span>
            <strong>{total.toLocaleString("ru-RU")} ₸</strong>
          </div>
          <Link
            to={canBook ? `/booking?carId=${car.id}&start=${startDate}&end=${endDate}` : "#"}
            className={`btn ${canBook ? "" : "btn-disabled"}`}
            aria-disabled={!canBook}
            onClick={(event) => { if (!canBook) event.preventDefault(); }}
          >
            Забронировать
          </Link>
        </aside>
      </div>
    </section>
  );
}
