import { Link, useNavigate, useParams } from "react-router";
import { getCarById } from "../data/cars";

export default function CarDetailsPage() {
  const { carId } = useParams();
  const navigate = useNavigate();

  const car = getCarById(carId);

  if (!car) {
    return (
      <section>
        <h1>Автомобиль не найден</h1>
        <p>Похоже, машины с таким id нет в парке.</p>
        <Link to="/cars" className="btn">
          ← Вернуться в каталог
        </Link>
      </section>
    );
  }

  return (
    <section className="details">
      <button className="btn btn-secondary" onClick={() => navigate(-1)}>
        ← Назад
      </button>
      <span className="card-class">{car.carClass}</span>
      <h1>
        {car.brand} {car.model}
      </h1>
      <p className="card-price">{car.pricePerDay.toLocaleString("ru-RU")} ₸/день</p>
      <ul className="details-list">
        <li>Год выпуска: {car.year}</li>
        <li>Коробка передач: {car.transmission}</li>
        <li>Количество мест: {car.seats}</li>
      </ul>
      <p>{car.description}</p>
      <p>Здесь будет календарь доступности и расчёт стоимости аренды.</p>
      <Link to="/booking" className="btn">
        Забронировать
      </Link>
    </section>
  );
}