// Match filters (country free, gender premium, search keywords) + local "recent people" history + public data (countries, online count).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { prefs } from './storage';

// country/gender: 'Anywhere' or ISO code / 'male'|'female'|'other'. topics: search keywords, matched first.
export type Filters = { country: string; gender: string; topics: string[] };
export type Partner = { id: string; display_name: string | null; age: number | null; country: string | null; photo_url: string | null };
export type RecentPerson = Partner & { room_id: string; met_at: string; duration_seconds: number | null; shared_interests: string[] };
export type Country = { code: string; name: string };

type Ctx = {
  filters: Filters;
  setFilters: (f: Filters) => void;
  recent: RecentPerson[];
  addRecent: (p: RecentPerson) => void;
  updateRecent: (room_id: string, patch: Partial<RecentPerson>) => void;
  removeRecent: (userId: string) => void;
  countries: Country[];
  countryName: (code?: string | null) => string;
};

const MatchContext = createContext<Ctx | null>(null);
const ANY: Filters = { country: 'Anywhere', gender: 'Anywhere', topics: [] };

export function MatchProvider({ children }: { children: React.ReactNode }) {
  const [filters, setFiltersState] = useState<Filters>(ANY);
  const [recent, setRecent] = useState<RecentPerson[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);

  useEffect(() => {
    prefs.get<Partial<Filters>>('filters', ANY).then((f) => setFiltersState({ ...ANY, ...f, topics: Array.isArray(f?.topics) ? f.topics : [] }));
    prefs.get<RecentPerson[]>('recent_people', []).then(setRecent);
    api<Country[]>('/meta/countries', { auth: false }).then(setCountries).catch(() => {});
  }, []);

  const setFilters = useCallback((f: Filters) => { setFiltersState(f); prefs.set('filters', f); }, []);

  const save = (list: RecentPerson[]) => { prefs.set('recent_people', list); return list; };
  const addRecent = useCallback((p: RecentPerson) => setRecent((r) => save([p, ...r.filter((x) => x.room_id !== p.room_id)].slice(0, 50))), []);
  const updateRecent = useCallback((room_id: string, patch: Partial<RecentPerson>) =>
    setRecent((r) => save(r.map((x) => (x.room_id === room_id ? { ...x, ...patch } : x)))), []);
  const removeRecent = useCallback((userId: string) => setRecent((r) => save(r.filter((x) => x.id !== userId))), []);

  const byCode = useMemo(() => new Map(countries.map((c) => [c.code, c.name])), [countries]);
  const countryName = useCallback((code?: string | null) => (code ? shortName(byCode.get(code) || code) : ''), [byCode]);

  const value = useMemo(() => ({ filters, setFilters, recent, addRecent, updateRecent, removeRecent, countries, countryName }),
    [filters, setFilters, recent, addRecent, updateRecent, removeRecent, countries, countryName]);
  return <MatchContext.Provider value={value}>{children}</MatchContext.Provider>;
}

/** pycountry names like "Korea, Republic of" -> "Korea" so they fit on chips. */
function shortName(n: string) {
  return n.replace(/,.*$/, '').replace(/ \(.*\)$/, '');
}

export function useMatch(): Ctx {
  const c = useContext(MatchContext);
  if (!c) throw new Error('useMatch outside MatchProvider');
  return c;
}

export const GENDERS = [{ id: 'male', label: 'Male' }, { id: 'female', label: 'Female' }, { id: 'other', label: 'Other' }];
export const MAX_TOPICS = 3;
/** Same rules as the server: lowercase, single spaces, 2-24 characters, no leading #. */
export function normalizeTopic(raw: string): string | null {
  const t = raw.normalize('NFKC').trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, ' ');
  if (t.length < 2 || t.length > 24 || /^\d+$/.test(t) || !/^[\p{L}\p{N}_+#&.' -]+$/u.test(t)) return null;
  return t;
}
export type TrendingTopics = { trending: { topic: string; people: number }[]; suggested: string[] };

export const INTERESTS = ['Music', 'Travel', 'Gaming', 'Movies', 'Fitness', 'Art', 'Food', 'Anime', 'Tech', 'Books'];
