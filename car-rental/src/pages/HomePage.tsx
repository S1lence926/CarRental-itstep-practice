import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import CarList from "../components/CarList";
import EmptyState from "../components/EmptyState";
import { getCars } from "../services/api";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1600&q=85";

export default function HomePage() {
  const { data: cars = [], isLoading, error } = useQuery({
    queryKey: ["cars"],
    queryFn: () => getCars(),
  });

  const featured = [...cars]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 6);
  const minPrice = cars.length > 0 ? Math.min(...cars.map((car) => car.pricePerDay)) : 0;

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Аренда автомобилей в Алматы</span>
          <h1>Машина на любой маршрут — за пару минут</h1>
          <p>
            Прозрачная цена, проверенный парк и выдача 24/7. Выберите автомобиль,
            даты и дополнительные опции — остальное мы возьмём на себя.
          </p>
          <div className="hero-actions">
            <Link to="/cars" className="btn">Выбрать автомобиль</Link>
            <a href="#how-it-works" className="btn btn-secondary">Как это работает</a>
          </div>
          <dl className="hero-stats">
            <div>
              <dt>Автомобилей в парке</dt>
              <dd>{cars.length || "18"}</dd>
            </div>
            <div>
              <dt>Цена от</dt>
              <dd>{minPrice ? `${minPrice.toLocaleString("ru-RU")} ₸` : "7 000 ₸"}</dd>
            </div>
            <div>
              <dt>Поддержка</dt>
              <dd>24/7</dd>
            </div>
          </dl>
        </div>
        <div className="hero-visual">
          <img src={HERO_IMAGE} alt="Автомобиль на дороге" fetchPriority="high" />
          <div className="hero-badge">
            <span>★ 4.9</span>
            <p>Средняя оценка парка</p>
          </div>
        </div>
      </section>

      <ul className="trust-strip" aria-label="Преимущества сервиса">
        <li>Без скрытых платежей</li>
        <li>Проверенные автомобили</li>
        <li>Бесплатная отмена до выдачи</li>
        <li>Поддержка 24/7</li>
      </ul>

      <section className="section">
        <div className="section-heading">
          <div>
            <h2>Популярные автомобили</h2>
            <p>Самые высокие оценки наших гостей.</p>
          </div>
          <Link to="/cars" className="section-link">Весь каталог →</Link>
        </div>
        {isLoading && <EmptyState text="Загружаем автомобили..." />}
        {error && !isLoading && (
          <p className="error" role="alert">
            Не удалось загрузить каталог. Проверьте, что backend запущен, или включите демо-режим.
          </p>
        )}
        {!isLoading && !error && <CarList cars={featured} />}
      </section>

      <section id="how-it-works" className="section">
        <div className="section-heading">
          <div>
            <h2>Как это работает</h2>
            <p>Три шага от выбора до выдачи автомобиля.</p>
          </div>
        </div>
        <ol className="steps">
          <li>
            <span>01</span>
            <h3>Выберите автомобиль</h3>
            <p>Фильтры по классу, цене и коробке передач помогут сузить выбор.</p>
          </li>
          <li>
            <span>02</span>
            <h3>Укажите даты</h3>
            <p>Календарь покажет занятые даты, а стоимость рассчитается сразу.</p>
          </li>
          <li>
            <span>03</span>
            <h3>Подтвердите бронь</h3>
            <p>Войдите в аккаунт и отслеживайте статус бронирования в личном кабинете.</p>
          </li>
        </ol>
      </section>

      <section className="cta-band">
        <div>
          <h2>Готовы к поездке?</h2>
          <p>Забронируйте автомобиль сегодня — отмена бесплатна до выдачи.</p>
        </div>
        <Link to="/cars" className="btn">Перейти в каталог</Link>
      </section>
    </div>
  );
}
