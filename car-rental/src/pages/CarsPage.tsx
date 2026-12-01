import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import CarList from "../components/CarList";
import { cars, carClasses } from "../data/cars";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useQuery } from "@tanstack/react-query";
import { getCars } from "../services/api";
import type { Car, Transmission } from "../types/car";

type SortOption = "default" | "price-asc" | "price-desc" | "year-desc" | "rating-desc";

const PAGE_SIZE = 6;

function sortCars(list: Car[], sort: SortOption): Car[] {
  const copy = [...list];
  if (sort === "price-asc") copy.sort((a, b) => a.pricePerDay - b.pricePerDay);
  if (sort === "price-desc") copy.sort((a, b) => b.pricePerDay - a.pricePerDay);
  if (sort === "year-desc") copy.sort((a, b) => b.year - a.year);
  if (sort === "rating-desc") copy.sort((a, b) => b.rating - a.rating);
  return copy;
}

export default function CarsPage() {
  const { data: carsData = cars } = useQuery({
    queryKey: ["cars"],
    queryFn: getCars,
  });
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const debouncedQuery = useDebouncedValue(query);
  const [carClass, setCarClass] = useState(searchParams.get("class") ?? "all");
  const [brand, setBrand] = useState(searchParams.get("brand") ?? "all");
  const [transmission, setTransmission] = useState(searchParams.get("transmission") ?? "all");
  const [seats, setSeats] = useState(searchParams.get("seats") ?? "all");
  const [maxPrice, setMaxPrice] = useState(Number(searchParams.get("maxPrice") ?? 52000));
  const [sort, setSort] = useState<SortOption>(
    (searchParams.get("sort") as SortOption | null) ?? "default",
  );
  const [page, setPage] = useState(Number(searchParams.get("page") ?? 1));

  const brands = useMemo(
    () => [...new Set(carsData.map((car) => car.brand))].sort((a, b) => a.localeCompare(b)),
    [carsData],
  );

  const visible = useMemo(() => {
    const normalizedQuery = debouncedQuery.trim().toLowerCase();
    const filtered = carsData
      .filter((car) => `${car.brand} ${car.model}`.toLowerCase().includes(normalizedQuery))
      .filter((car) => carClass === "all" || car.carClass === carClass)
      .filter((car) => brand === "all" || car.brand === brand)
      .filter((car) => transmission === "all" || car.transmission === transmission)
      .filter((car) => seats === "all" || car.seats >= Number(seats))
      .filter((car) => car.pricePerDay <= maxPrice);
    return sortCars(filtered, sort);
  }, [brand, carClass, carsData, debouncedQuery, maxPrice, seats, sort, transmission]);

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const paginated = visible.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
    if (carClass !== "all") params.set("class", carClass);
    if (brand !== "all") params.set("brand", brand);
    if (transmission !== "all") params.set("transmission", transmission);
    if (seats !== "all") params.set("seats", seats);
    if (maxPrice < 52000) params.set("maxPrice", String(maxPrice));
    if (sort !== "default") params.set("sort", sort);
    if (safePage > 1) params.set("page", String(safePage));
    setSearchParams(params, { replace: true });
  }, [brand, carClass, debouncedQuery, maxPrice, safePage, seats, sort, setSearchParams, transmission]);

  const handleReset = () => {
    setQuery("");
    setCarClass("all");
    setBrand("all");
    setTransmission("all");
    setSeats("all");
    setMaxPrice(52000);
    setSort("default");
    setPage(1);
  };

  return (
    <section>
      <div className="page-heading">
        <div>
          <h1>Каталог автомобилей</h1>
          <p>Найдено автомобилей: {visible.length}</p>
        </div>
      </div>

      <div className="catalog-toolbar">
        <label className="control-wide">
          <span>Поиск</span>
          <input
            className="search"
            type="search"
            placeholder="Марка или модель"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(1); }}
          />
        </label>
        <label>
          <span>Класс</span>
          <select className="filter" value={carClass} onChange={(event) => { setCarClass(event.target.value); setPage(1); }}>
            <option value="all">Все классы</option>
            {carClasses.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>
          <span>Марка</span>
          <select className="filter" value={brand} onChange={(event) => { setBrand(event.target.value); setPage(1); }}>
            <option value="all">Все марки</option>
            {brands.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>
          <span>Коробка</span>
          <select className="filter" value={transmission} onChange={(event) => { setTransmission(event.target.value as Transmission | "all"); setPage(1); }}>
            <option value="all">Любая</option>
            <option value="автомат">Автомат</option>
            <option value="механика">Механика</option>
          </select>
        </label>
        <label>
          <span>Места</span>
          <select className="filter" value={seats} onChange={(event) => { setSeats(event.target.value); setPage(1); }}>
            <option value="all">Любое</option>
            <option value="5">От 5 мест</option>
            <option value="7">От 7 мест</option>
          </select>
        </label>
        <label className="price-control">
          <span>До {maxPrice.toLocaleString("ru-RU")} ₸ / сутки</span>
          <input
            type="range"
            min="7000"
            max="52000"
            step="1000"
            value={maxPrice}
            onChange={(event) => { setMaxPrice(Number(event.target.value)); setPage(1); }}
          />
        </label>
        <label>
          <span>Сортировка</span>
          <select className="filter" value={sort} onChange={(event) => { setSort(event.target.value as SortOption); setPage(1); }}>
            <option value="default">По умолчанию</option>
            <option value="price-asc">Сначала дешевле</option>
            <option value="price-desc">Сначала дороже</option>
            <option value="year-desc">Сначала новее</option>
            <option value="rating-desc">По рейтингу</option>
          </select>
        </label>
        <button className="btn btn-secondary reset-filter" type="button" onClick={handleReset}>Сбросить</button>
      </div>

      <CarList cars={paginated} />

      {pageCount > 1 && (
        <nav className="pagination" aria-label="Страницы каталога">
          <button type="button" disabled={safePage === 1} onClick={() => setPage(safePage - 1)}>Назад</button>
          {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
            <button
              type="button"
              key={number}
              className={number === safePage ? "active" : undefined}
              onClick={() => setPage(number)}
            >
              {number}
            </button>
          ))}
          <button type="button" disabled={safePage === pageCount} onClick={() => setPage(safePage + 1)}>Вперёд</button>
        </nav>
      )}
    </section>
  );
}
