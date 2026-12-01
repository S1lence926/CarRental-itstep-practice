import { useQuery } from "@tanstack/react-query";
import { getCars } from "../services/api";

export default function AdminPage() {
  const { data: cars = [] } = useQuery({
    queryKey: ["admin-cars"],
    queryFn: getCars,
  });

  const revenue = cars.reduce((sum, car) => sum + car.pricePerDay, 0);
  const occupied = cars.filter((car) => !car.available).length;

  return (
    <section>
      <div className="page-heading">
        <div>
          <h1>Панель администратора</h1>
          <p>Управление парком и бронированиями</p>
        </div>
      </div>
      <div className="admin-stats">
        <article><span>Автомобилей</span><strong>{cars.length}</strong></article>
        <article><span>Занято сейчас</span><strong>{occupied}</strong></article>
        <article><span>Стоимость в сутки</span><strong>{revenue.toLocaleString("ru-RU")} ₸</strong></article>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Автомобиль</th><th>Класс</th><th>Цена</th><th>Доступность</th><th>Действие</th></tr></thead>
          <tbody>
            {cars.map((car) => (
              <tr key={car.id}>
                <td>{car.brand} {car.model}</td>
                <td>{car.carClass}</td>
                <td>{car.pricePerDay.toLocaleString("ru-RU")} ₸</td>
                <td>{car.available ? "Свободен" : "Занят"}</td>
                <td><button className="btn btn-secondary" type="button">Редактировать</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
