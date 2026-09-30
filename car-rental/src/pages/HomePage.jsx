import { Link } from "react-router";
import CarList from "../components/CarList";
import { cars } from "../data/cars";

export default function HomePage() {
    const featured = [...cars]
    .sort((a, b) => a.pricePerDay - b.pricePerDay)
    .slice(0, 3);

  return (
    <section>
      <h1>Аренда автомобилей без лишних хлопот</h1>
      <p>
        CarRental помогает за пару минут найти свободный автомобиль на нужные
        даты, рассчитать стоимость аренды и оформить бронь онлайн — без звонков
        и визита в офис.
      </p>
      <h2>Самые выгодные</h2>
      <CarList cars={featured} />
      <p>
        <Link to="/cars">Смотреть весь каталог →</Link>
      </p>
    </section>
  );
}