import { Search, MapPin, ChevronRight, LoaderCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

// Pencarian lokasi dengan keadaan loading yang jelas: tombol berputar,
// input terkunci, dan kerangka hasil selama menunggu backend.
export default function SearchBar({ query, setQuery, results, searching, onSearch, onChoose }) {
  return (
    <>
      <form className="search glass" onSubmit={onSearch} role="search" aria-busy={searching}>
        {searching
          ? <LoaderCircle size={18} strokeWidth={2.2} className="spin" aria-hidden="true" />
          : <Search size={18} strokeWidth={2.1} aria-hidden="true" />}
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari kota"
          aria-label="Cari lokasi"
          autoComplete="off"
          disabled={searching}
          className="search-input"
        />
        {query && !searching && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="icon-button search-clear"
            onClick={() => setQuery('')}
            aria-label="Hapus teks pencarian"
          >
            <X size={16} strokeWidth={2.2} aria-hidden="true" />
          </Button>
        )}
        {(query || searching) && (
          <Button type="submit" className="search-submit" disabled={searching}>
            {searching ? 'Mencari...' : 'Cari'}
          </Button>
        )}
      </form>

      {searching && (
        <div className="results glass search-loading" role="status" aria-live="polite">
          <span className="sr-only">Mencari lokasi...</span>
          {[0, 1, 2].map((row) => (
            <div className="search-skeleton-row" key={row} aria-hidden="true">
              <Skeleton className="search-skeleton-icon" />
              <span className="search-skeleton-text">
                <Skeleton className="search-skeleton-title" />
                <Skeleton className="search-skeleton-subtitle" />
              </span>
            </div>
          ))}
        </div>
      )}

      {!searching && results.length > 0 && (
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