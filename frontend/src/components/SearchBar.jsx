import { Search, MapPin, ChevronRight } from 'lucide-react';

export default function SearchBar({ query, setQuery, results, onSearch, onChoose }) {
  return (
    <>
      <form className="search glass" onSubmit={onSearch} role="search">
        <Search size={18} strokeWidth={2.1} aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari kota"
          aria-label="Cari lokasi"
          autoComplete="off"
        />
        {query && (
          <button type="submit" className="search-submit">Cari</button>
        )}
      </form>
      {results.length > 0 && (
        <ul className="results glass">
          {results.map((loc) => (
            <li key={`${loc.id}-${loc.latitude}-${loc.longitude}`}>
              <button type="button" onClick={() => onChoose(loc)}>
                <MapPin size={17} strokeWidth={2} aria-hidden="true" />
                <span className="result-text">
                  <strong>{loc.name}</strong>
                  <small>{[loc.admin1, loc.country].filter(Boolean).join(', ')}</small>
                </span>
                <ChevronRight size={17} strokeWidth={2} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}