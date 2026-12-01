import type { CarClass } from "../types/car";

interface ClassFilterProps {
  classes: CarClass[];
  value: string;
  onChange: (value: string) => void;
}

export default function ClassFilter({ classes, value, onChange }: ClassFilterProps) {
  return (
    <select
      className="filter"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="all">Все классы</option>
      {classes.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </select>
  );
}