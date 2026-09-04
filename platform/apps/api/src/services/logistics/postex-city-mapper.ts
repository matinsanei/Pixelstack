// platform/apps/api/src/services/logistics/postex-city-mapper.ts
import cityData from './postex-cities.json' with { type: 'json' };

export interface PostexCity { id: number; name: string; province_id: number; province_name: string; }
export interface PostexProvince { id: number; name: string; }

const cities: PostexCity[] = (cityData as any).cities;
const provinces: PostexProvince[] = (cityData as any).provinces;

const cityById = new Map<number, PostexCity>();
const cityByName = new Map<string, PostexCity>();
const citiesByProvince = new Map<number, PostexCity[]>();

function normalizeCityName(name: string): string {
  return String(name || '').trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').toLowerCase();
}
for (const c of cities) {
  if (!cityById.has(c.id)) cityById.set(c.id, c);
  const norm = normalizeCityName(c.name);
  if (!cityByName.has(norm)) cityByName.set(norm, c);
  const list = citiesByProvince.get(c.province_id) || [];
  list.push(c);
  citiesByProvince.set(c.province_id, list);
}
const provinceById = new Map<number, PostexProvince>();
for (const p of provinces) provinceById.set(p.id, p);

export function getPostexCityById(id: number): PostexCity | undefined { return cityById.get(Number(id)); }
export function getPostexProvinceById(id: number): PostexProvince | undefined { return provinceById.get(Number(id)); }
export function getPostexCityByName(name: string): PostexCity | undefined {
  if (!name) return undefined;
  const norm = normalizeCityName(name);
  if (cityByName.has(norm)) return cityByName.get(norm);
  for (const [k, v] of cityByName.entries()) if (k === norm || norm.includes(k) || k.includes(norm)) return v;
  return undefined;
}
export function normalizePostexCityId(input: string | number | undefined): number | null {
  if (input == null || input === '') return null;
  const num = Number(String(input).trim());
  if (Number.isFinite(num) && num > 0) { if (cityById.has(num)) return num; return num; }
  const byName = getPostexCityByName(String(input)); return byName ? byName.id : null;
}
export function getAllPostexProvinces(): PostexProvince[] { return [...provinces]; }
export function getPostexCitiesByProvinceId(pid: number): PostexCity[] { return citiesByProvince.get(Number(pid)) || []; }
export function getAllPostexCities(): PostexCity[] { return [...cities]; }
