export default function SearchBar({ query, setQuery, results, onSearch, onChoose }) {
  return (
    <>
      <form className="search" onSubmit={onSearch}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari kota, misalnya Bukittinggi"
          aria-label="Cari lokasi"
        />
        <button type="submit">Cari</button>
      </form>
      {results.length > 0 && (
        <ul className="results">
          {results.map((loc) => (
            <li key={`${loc.id}-${loc.latitude}-${loc.longitude}`}>
              <button type="button" onClick={() => onChoose(loc)}>
                <strong>{loc.name}</strong>
                <span>{[loc.admin1, loc.country].filter(Boolean).join(', ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}