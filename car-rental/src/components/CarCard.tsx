import { Link, useLocation, useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Car } from "../types/car";
import { FALLBACK_CAR_IMAGE } from "../data/cars";
import { getFavorites, toggleFavorite } from "../services/api";
import { useAuthStore } from "../stores/authStore";

interface CarCardProps {
  car: Car;
}

export default function CarCard({ car }: CarCardProps) {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const favorites = useQuery({
    queryKey: ["favorites"],
    queryFn: getFavorites,
    enabled: Boolean(user),
  });
  const favorite = Boolean(user) && (favorites.data ?? []).includes(car.id);

  const mutation = useMutation({
    mutationFn: (next: boolean) => toggleFavorite(car.id, next),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: ["favorites"] });
      const previous = queryClient.getQueryData<number[]>(["favorites"]) ?? [];
      const optimistic = next
        ? [...new Set([...previous, car.id])]
        : previous.filter((id) => id !== car.id);
      queryClient.setQueryData(["favorites"], optimistic);
      return { previous };
    },
    onError: (_error, _next, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["favorites"], context.previous);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["favorites"] }),
  });

  const handleFavorite = () => {
    if (!user) {
      navigate("/login", {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }
    mutation.mutate(!favorite);
  };

  return (
    <article className="card">
      <div className="card-media">
        <Link to={`/cars/${car.id}`} className="card-image-wrap" aria-label={`Подробнее о ${car.brand} ${car.model}`}>
          <img
            className="card-image"
            src={car.images[0] ?? FALLBACK_CAR_IMAGE}
            alt={`${car.brand} ${car.model}`}
            loading="lazy"
            onError={(event) => {
              if (event.currentTarget.src !== FALLBACK_CAR_IMAGE) {
                event.currentTarget.src = FALLBACK_CAR_IMAGE;
              }
            }}
          />
          <span className="card-class">{car.carClass}</span>
          <span className={`availability ${car.available ? "" : "unavailable"}`}>
            {car.available ? "Свободен" : "Занят"}
          </span>
        </Link>
        <button
          className={`favorite-button ${favorite ? "active" : ""}`}
          type="button"
          onClick={handleFavorite}
          aria-label={favorite ? "Убрать из избранного" : "Добавить в избранное"}
          aria-pressed={favorite}
          title={user ? undefined : "Войдите, чтобы сохранить автомобиль"}
        >
          ♥
        </button>
      </div>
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
          <span>{car.seats} мест</span>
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
