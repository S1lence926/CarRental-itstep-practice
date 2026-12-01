import { Link } from "react-router";
import CarList from "../components/CarList";
import { cars } from "../data/cars";

export default function HomePage() {
  const featured = [...cars]
    .sort((a, b) => a.pricePerDay - b.pricePerDay)
    .slice(0, 6);

  return (
    <section>
      <div className="page-heading">
        <div>
          <h1>Аренда автомобилей без лишних хлопот</h1>
          <p>Выберите автомобиль, даты и оформите бронь за пару минут.</p>
        </div>
        <Link to="/cars" className="btn">Перейти в каталог</Link>
      </div>
      <h2>Популярные автомобили</h2>
      <CarList cars={featured} />
    </section>
  );
}