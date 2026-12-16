import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import CarList from "../components/CarList";
import EmptyState from "../components/EmptyState";
import { getCars, getFavorites } from "../services/api";

export default function FavoritesPage() {
  const favorites = useQuery({ queryKey: ["favorites"], queryFn: getFavorites });
  const cars = useQuery({ queryKey: ["cars"], queryFn: () => getCars() });

  const isLoading = favorites.isLoading || cars.isLoading;
  const error = favorites.error ?? cars.error;
  const items = (cars.data ?? []).filter((car) => (favorites.data ?? []).includes(car.id));

  return (
    <section>
      <div className="page-heading">
        <div>
          <h1>Избранные автомобили</h1>
          <p>Сохраняйте машины, чтобы вернуться к ним позже.</p>
        </div>
        <Link to="/cars" className="btn btn-secondary">В каталог</Link>
      </div>
      {isLoading && <EmptyState text="Загружаем избранное..." />}
      {error && !isLoading && (
        <p className="error" role="alert">Не удалось загрузить избранное. Попробуйте обновить страницу.</p>
      )}
      {!isLoading && !error && items.length === 0 && (
        <EmptyState text="Пока ничего не добавлено. Нажмите на сердечко в карточке автомобиля." />
      )}
      {items.length > 0 && <CarList cars={items} />}
    </section>
  );
}
