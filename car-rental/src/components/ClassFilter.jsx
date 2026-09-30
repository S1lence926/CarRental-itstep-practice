export default function ClassFilter({ classes, value, onChange }) {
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