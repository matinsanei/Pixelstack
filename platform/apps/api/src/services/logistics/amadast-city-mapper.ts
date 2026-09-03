// platform/apps/api/src/services/logistics/amadast-city-mapper.ts
import cityData from './amadast-cities.json' with { type: 'json' };

export interface AmadastCity {
  id: number;
  name: string;
  province_id: number;
  province_name: string;
}

export interface AmadastProvince {
  id: number;
  name: string;
}

const cities: AmadastCity[] = (cityData as any).cities;
const provinces: AmadastProvince[] = (cityData as any).provinces;

const cityById = new Map<number, AmadastCity>();
const cityByName = new Map<string, AmadastCity>();
const citiesByProvince = new Map<number, AmadastCity[]>();

for (const c of cities) {
  cityById.set(c.id, c);
  // normalized name for lookup (trim + replace Arabic ي/ك with Persian)
  const norm = normalizeCityName(c.name);
  if (!cityByName.has(norm)) cityByName.set(norm, c);
  const list = citiesByProvince.get(c.province_id) || [];
  list.push(c);
  citiesByProvince.set(c.province_id, list);
}

const provinceById = new Map<number, AmadastProvince>();
for (const p of provinces) provinceById.set(p.id, p);

export function normalizeCityName(name: string): string {
  return String(name || '')
    .trim()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function getAmadastCityById(id: number): AmadastCity | undefined {
  return cityById.get(Number(id));
}

export function getAmadastProvinceById(id: number): AmadastProvince | undefined {
  return provinceById.get(Number(id));
}

export function getAmadastCityByName(name: string): AmadastCity | undefined {
  if (!name) return undefined;
  const norm = normalizeCityName(name);
  // direct hit
  if (cityByName.has(norm)) return cityByName.get(norm);
  // try without diacritics / suffixes
  for (const [k, v] of cityByName.entries()) {
    if (k === norm || norm.includes(k) || k.includes(norm)) return v;
  }
  return undefined;
}

export function normalizeCityId(input: string | number | undefined): number | null {
  if (input == null || input === '') return null;
  const num = Number(String(input).replace(/^AMDSP-/i, '').trim());
  if (Number.isFinite(num) && num > 0) {
    if (cityById.has(num)) return num;
    // numeric but not found -> still return if >0 for flexibility
    return num;
  }
  // try name lookup
  const byName = getAmadastCityByName(String(input));
  return byName ? byName.id : null;
}

export function getAllProvinces(): AmadastProvince[] {
  return [...provinces];
}

export function getCitiesByProvinceId(provinceId: number): AmadastCity[] {
  return citiesByProvince.get(Number(provinceId)) || [];
}

export function getAllCities(): AmadastCity[] {
  return [...cities];
}

export function getProvinceIdByCityId(cityId: number): number | null {
  const c = cityById.get(Number(cityId));
  return c ? c.province_id : null;
}
