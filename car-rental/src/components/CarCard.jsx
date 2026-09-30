import { Link } from "react-router";

export default function CarCard({ car }) {
  return (
    <article className="card">
      <span className="card-class">{car.carClass}</span>
      <h3 className="card-title">
        {car.brand} {car.model}
      </h3>
      <p className="card-meta">
        {car.year} · {car.transmission}
      </p>
      <p className="card-price">{car.pricePerDay.toLocaleString("ru-RU")} ₸/день</p>
      <Link to={`/cars/${car.id}`} className="card-link btn">
        Подробнее →
      </Link>
    </article>
  );
}