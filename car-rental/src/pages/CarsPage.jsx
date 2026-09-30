import { useState } from "react";
import SearchBar from "../components/SearchBar";
import ClassFilter from "../components/ClassFilter";
import CarList from "../components/CarList";
import { cars, carClasses } from "../data/cars";

function sortCars(list, sort) {
  const copy = [...list]; 
  if (sort === "price-asc") copy.sort((a, b) => a.pricePerDay - b.pricePerDay);
  if (sort === "price-desc") copy.sort((a, b) => b.pricePerDay - a.pricePerDay);
  if (sort === "year-desc") copy.sort((a, b) => b.year - a.year);
  return copy;
}

export default function CarsPage() {
  const [query, setQuery] = useState("");
  const [carClass, setCarClass] = useState("all");
  const [sort, setSort] = useState("default");

  const q = query.trim().toLowerCase();

  const filtered = cars
    .filter((car) => `${car.brand} ${car.model}`.toLowerCase().includes(q))
    .filter((car) => carClass === "all" || car.carClass === carClass);

  const visible = sortCars(filtered, sort);

  const handleReset = () => {
    setQuery("");
    setCarClass("all");
    setSort("default");
  };

  return (
    <section>
      <h1>Каталог автомобилей</h1>
      <div className="toolbar">
        <SearchBar value={query} onChange={setQuery} />
        <ClassFilter classes={carClasses} value={carClass} onChange={setCarClass} />
        <select
          className="filter"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="default">По умолчанию</option>
          <option value="price-asc">Сначала дешевле</option>
          <option value="price-desc">Сначала дороже</option>
          <option value="year-desc">Сначала новее</option>
        </select>
        <button className="btn btn-secondary" onClick={handleReset}>
          Сбросить
        </button>
      </div>
      <p>Найдено автомобилей: {visible.length}</p>
      <CarList cars={visible} />
    </section>
  );
}