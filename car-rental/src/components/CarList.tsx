import CarCard from "./CarCard";
import type { Car } from "../types/car";

export default function CarList({ cars }: { cars: Car[] }) {
  if (cars.length === 0) {
    return (
      <p className="empty">
        Автомобили не найдены — попробуйте изменить запрос или сбросить фильтры
      </p>
    );
  }

  return (
    <div className="grid">
      {cars.map((car) => (
        <CarCard key={car.id} car={car} />
      ))}
    </div>
  );
}