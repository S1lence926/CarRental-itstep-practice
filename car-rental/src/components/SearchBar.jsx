export default function SearchBar({ value, onChange }) {
  return (
    <input
      className="search"
      type="search"
      placeholder="Поиск по марке и модели..."
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}