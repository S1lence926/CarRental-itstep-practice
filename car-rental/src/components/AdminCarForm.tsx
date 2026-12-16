import { useState, type FormEvent } from "react";
import { ApiRequestError, createCar, updateCar } from "../services/api";
import type { Car, CarClass, FuelType, Transmission } from "../types/car";

interface AdminCarFormProps {
  car?: Car;
  onSaved: () => void;
  onCancel: () => void;
}

export default function AdminCarForm({ car, onSaved, onCancel }: AdminCarFormProps) {
  const [brand, setBrand] = useState(car?.brand ?? "");
  const [model, setModel] = useState(car?.model ?? "");
  const [carClass, setCarClass] = useState<CarClass>(car?.carClass ?? "эконом");
  const [year, setYear] = useState(car?.year ?? new Date().getFullYear());
  const [transmission, setTransmission] = useState<Transmission>(car?.transmission ?? "автомат");
  const [fuel, setFuel] = useState<FuelType>(car?.fuel ?? "бензин");
  const [seats, setSeats] = useState(car?.seats ?? 5);
  const [pricePerDay, setPricePerDay] = useState(car?.pricePerDay ?? 10000);
  const [available, setAvailable] = useState(car?.available ?? true);
  const [description, setDescription] = useState(car?.description ?? "");
  const [images, setImages] = useState((car?.images ?? []).join("\n"));
  const [features, setFeatures] = useState((car?.features ?? []).join("\n"));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!brand.trim() || !model.trim()) {
      setError("Укажите марку и модель.");
      return;
    }
    setSaving(true);
    const payload = {
      brand: brand.trim(),
      model: model.trim(),
      carClass,
      year,
      transmission,
      fuel,
      seats,
      pricePerDay,
      rating: car?.rating ?? 0,
      reviewCount: car?.reviewCount ?? 0,
      available,
      description: description.trim(),
      images: images.split("\n").map((item) => item.trim()).filter(Boolean),
      features: features.split("\n").map((item) => item.trim()).filter(Boolean),
    };
    try {
      if (car) {
        await updateCar(car.id, payload);
      } else {
        await createCar(payload);
      }
      onSaved();
    } catch (requestError) {
      if (requestError instanceof ApiRequestError && requestError.status === 400) {
        setError("Проверьте поля: класс, коробка, топливо, цена и количество мест.");
      } else {
        setError("Не удалось сохранить автомобиль. Попробуйте ещё раз.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="admin-form" onSubmit={handleSubmit}>
      <h2>{car ? "Редактировать автомобиль" : "Добавить автомобиль"}</h2>
      <div className="admin-form-grid">
        <label>Марка<input value={brand} onChange={(event) => setBrand(event.target.value)} maxLength={100} required /></label>
        <label>Модель<input value={model} onChange={(event) => setModel(event.target.value)} maxLength={100} required /></label>
        <label>Класс
          <select value={carClass} onChange={(event) => setCarClass(event.target.value as CarClass)}>
            <option value="эконом">эконом</option>
            <option value="SUV">SUV</option>
            <option value="премиум">премиум</option>
            <option value="электро">электро</option>
          </select>
        </label>
        <label>Год<input type="number" value={year} min={1990} max={2100} onChange={(event) => setYear(Number(event.target.value))} required /></label>
        <label>Коробка
          <select value={transmission} onChange={(event) => setTransmission(event.target.value as Transmission)}>
            <option value="автомат">автомат</option>
            <option value="механика">механика</option>
          </select>
        </label>
        <label>Топливо
          <select value={fuel} onChange={(event) => setFuel(event.target.value as FuelType)}>
            <option value="бензин">бензин</option>
            <option value="дизель">дизель</option>
            <option value="гибрид">гибрид</option>
            <option value="электро">электро</option>
          </select>
        </label>
        <label>Мест<input type="number" value={seats} min={1} max={60} onChange={(event) => setSeats(Number(event.target.value))} required /></label>
        <label>Цена за сутки, ₸<input type="number" value={pricePerDay} min={0} step={500} onChange={(event) => setPricePerDay(Number(event.target.value))} required /></label>
        <label className="admin-checkbox">
          <input type="checkbox" checked={available} onChange={(event) => setAvailable(event.target.checked)} />
          Доступен для бронирования
        </label>
      </div>
      <label>Описание<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} maxLength={5000} /></label>
      <label>Фото (по одному URL в строке)<textarea value={images} onChange={(event) => setImages(event.target.value)} rows={3} /></label>
      <label>Оборудование (по одному пункту в строке)<textarea value={features} onChange={(event) => setFeatures(event.target.value)} rows={3} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="admin-form-actions">
        <button className="btn" type="submit" disabled={saving}>{saving ? "Сохраняем..." : "Сохранить"}</button>
        <button className="btn btn-secondary" type="button" onClick={onCancel}>Отмена</button>
      </div>
    </form>
  );
}
