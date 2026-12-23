import { Search, MapPin, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function SearchBar({ query, setQuery, results, onSearch, onChoose }) {
  return (
    <>
      <form className="search glass" onSubmit={onSearch} role="search">
        <Search size={18} strokeWidth={2.1} aria-hidden="true" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari kota"
          aria-label="Cari lokasi"
          autoComplete="off"
          className="search-input"
        />
        {query && (
          <Button type="submit" className="search-submit">Cari</Button>
        )}
      </form>
      {results.length > 0 && (
        <ul className="results glass">
          {results.map((loc) => (
            <li key={`${loc.id}-${loc.latitude}-${loc.longitude}`}>
              <Button
                type="button"
                variant="ghost"
                className="result-row"
                onClick={() => onChoose(loc)}
              >
                <MapPin size={17} strokeWidth={2} aria-hidden="true" />
                <span className="result-text">
                  <strong>{loc.name}</strong>
                  <small>{[loc.admin2, loc.admin1, loc.country].filter(Boolean).join(', ')}</small>
                </span>
                <ChevronRight size={17} strokeWidth={2} aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}