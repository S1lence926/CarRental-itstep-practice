import { Link } from "react-router";
import type { Car } from "../types/car";
import { useState } from "react";
import { toggleFavorite } from "../services/api";

interface CarCardProps {
  car: Car;
}

export default function CarCard({ car }: CarCardProps) {
  const image = car.images[0];
  const [favorite, setFavorite] = useState(() =>
    (JSON.parse(window.localStorage.getItem("carrental-favorites") ?? "[]") as number[]).includes(car.id),
  );
  const handleFavorite = async () => {
    const next = !favorite;
    setFavorite(next);
    await toggleFavorite(car.id, next);
  };

  return (
    <article className="card">
      <Link to={`/cars/${car.id}`} className="card-image-wrap" aria-label={`Подробнее о ${car.brand} ${car.model}`}>
        <img className="card-image" src={image} alt={`${car.brand} ${car.model}`} />
        <span className="card-class">{car.carClass}</span>
        <button className={`favorite-button ${favorite ? "active" : ""}`} type="button" onClick={(event) => { event.preventDefault(); void handleFavorite(); }} aria-label="Избранное">♥</button>
        {!car.available && <span className="availability unavailable">Занят</span>}
        {car.available && <span className="availability">Свободен</span>}
      </Link>
      <div className="card-body">
        <div className="card-heading">
          <div>
            <p className="card-brand">{car.brand}</p>
            <h3 className="card-title">{car.model}</h3>
          </div>
          <span className="card-rating" title={`${car.reviewCount} отзывов`}>★ {car.rating}</span>
        </div>
        <div className="card-specs">
          <span>{car.year}</span>
          <span>{car.transmission}</span>
          <span>{car.fuel}</span>
          <span>{car.seats} места</span>
        </div>
        <div className="card-footer">
          <p className="card-price">
            <strong>{car.pricePerDay.toLocaleString("ru-RU")} ₸</strong>
            <span>/ сутки</span>
          </p>
          <Link to={`/cars/${car.id}`} className="card-link" aria-label={`Выбрать ${car.brand} ${car.model}`}>
            Выбрать
          </Link>
        </div>
      </div>
    </article>
  );
}