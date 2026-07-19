import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Users, GraduationCap, BookOpen, X } from "lucide-react";
import apiClient from "../../api/axiosClient";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";

const SECTION_META = {
  students: { label: "Students", icon: Users },
  faculty: { label: "Faculty", icon: GraduationCap },
  courses: { label: "Courses", icon: BookOpen },
};

export default function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const navigate = useNavigate();
  const debouncedQuery = useDebouncedValue(query, 300);

  useEffect(() => {
    if (debouncedQuery.trim().length < 2) {
      setResults(null);
      return;
    }
    apiClient
      .get("/admin/search", { params: { q: debouncedQuery } })
      .then(({ data }) => setResults(data))
      .catch(() => setResults(null));
  }, [debouncedQuery]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (link) => {
    setQuery("");
    setResults(null);
    setIsOpen(false);
    navigate(link);
  };

  const totalResults = results
    ? results.students.length + results.faculty.length + results.courses.length
    : 0;

  return (
    <div ref={containerRef} className="relative hidden md:block w-72">
      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        placeholder="Search students, faculty, courses..."
        className="input-field pl-9 pr-8 !py-2 text-sm"
      />
      {query && (
        <button
          onClick={() => {
            setQuery("");
            setResults(null);
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600"
          aria-label="Clear search"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}

      {isOpen && query.trim().length >= 2 && (
        <div className="absolute z-30 mt-2 w-full max-w-md border border-navy-100 dark:border-navy-700 rounded-lg bg-white dark:bg-navy-800 shadow-card max-h-80 overflow-y-auto">
          {results === null ? (
            <p className="px-4 py-3 text-sm text-navy-400">Searching...</p>
          ) : totalResults === 0 ? (
            <p className="px-4 py-3 text-sm text-navy-400">No matches found.</p>
          ) : (
            Object.entries(SECTION_META).map(([key, { label, icon: Icon }]) => {
              const items = results[key];
              if (!items || items.length === 0) return null;
              return (
                <div key={key}>
                  <p className="px-4 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-navy-400">
                    {label}
                  </p>
                  {items.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.link)}
                      className="w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-navy-50 dark:hover:bg-navy-700/40 transition-colors"
                    >
                      <Icon className="w-4 h-4 text-navy-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-navy-800 dark:text-navy-100 truncate">{item.label}</p>
                        <p className="text-xs text-navy-400 truncate">{item.sublabel}</p>
                      </div>
                    </button>
                  ))}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
