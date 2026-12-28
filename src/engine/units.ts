import type { DimensionMap, DimensionName, Quantity, UnitDef } from './types';

export const NUMERAL_SCALES: Record<string, number> = {
  hundred: 1e2,
  thousand: 1e3,
  thousands: 1e3,
  million: 1e6,
  millions: 1e6,
  billion: 1e9,
  billions: 1e9,
  trillion: 1e12,
  trillions: 1e12,
  lakh: 1e5,
  lakhs: 1e5,
  lac: 1e5,
  lacs: 1e5,
  crore: 1e7,
  crores: 1e7,
  cr: 1e7,
  arab: 1e9,
};

/** Base units per dimension:
 * length -> m
 * mass -> g
 * time -> s
 * data -> B
 * volume -> L
 * area -> m²
 * energy -> J
 * power -> W
 * pressure -> Pa
 * angle -> rad
 * temperature -> K (affine)
 */
export const BASE_UNIT_SYMBOL: Record<DimensionName, string> = {
  length: 'm',
  mass: 'g',
  time: 's',
  data: 'B',
  volume: 'L',
  area: 'm²',
  energy: 'J',
  power: 'W',
  pressure: 'Pa',
  angle: 'rad',
  temperature: 'K',
};

export const UNIT_DEFS: UnitDef[] = [
  // Length (base: m)
  { symbol: 'nm', aliases: ['nm', 'nanometer', 'nanometers'], dimension: 'length', toBase: 1e-9 },
  { symbol: 'um', aliases: ['um', 'µm', 'micrometer', 'micrometers'], dimension: 'length', toBase: 1e-6 },
  { symbol: 'mm', aliases: ['mm', 'millimeter', 'millimeters', 'millimetre', 'millimetres'], dimension: 'length', toBase: 0.001 },
  { symbol: 'cm', aliases: ['cm', 'centimeter', 'centimeters', 'centimetre', 'centimetres'], dimension: 'length', toBase: 0.01 },
  { symbol: 'm', aliases: ['m', 'meter', 'meters', 'metre', 'metres'], dimension: 'length', toBase: 1 },
  { symbol: 'km', aliases: ['km', 'kilometer', 'kilometers', 'kilometre', 'kilometres'], dimension: 'length', toBase: 1000 },
  { symbol: 'in', aliases: ['in', 'inch', 'inches'], dimension: 'length', toBase: 0.0254 },
  { symbol: 'ft', aliases: ['ft', 'foot', 'feet'], dimension: 'length', toBase: 0.3048 },
  { symbol: 'yd', aliases: ['yd', 'yard', 'yards'], dimension: 'length', toBase: 0.9144 },
  { symbol: 'mi', aliases: ['mi', 'mile', 'miles'], dimension: 'length', toBase: 1609.344 },
  { symbol: 'nmi', aliases: ['nmi', 'nautical_mile'], dimension: 'length', toBase: 1852 },

  // Mass (base: g)
  { symbol: 'mg', aliases: ['mg', 'milligram', 'milligrams'], dimension: 'mass', toBase: 0.001 },
  { symbol: 'g', aliases: ['g', 'gm', 'gram', 'grams'], dimension: 'mass', toBase: 1 },
  { symbol: 'kg', aliases: ['kg', 'kgs', 'kilogram', 'kilograms'], dimension: 'mass', toBase: 1000 },
  { symbol: 't', aliases: ['t', 'tonne', 'tonnes', 'metric_ton'], dimension: 'mass', toBase: 1e6 },
  { symbol: 'oz', aliases: ['oz', 'ounce', 'ounces'], dimension: 'mass', toBase: 28.349523125 },
  { symbol: 'lb', aliases: ['lb', 'lbs', 'pound', 'pounds'], dimension: 'mass', toBase: 453.59237 },
  { symbol: 'st', aliases: ['st', 'stone', 'stones'], dimension: 'mass', toBase: 6350.29318 },

  // Time (base: s)
  { symbol: 'ms', aliases: ['ms', 'millisecond', 'milliseconds'], dimension: 'time', toBase: 0.001 },
  { symbol: 's', aliases: ['s', 'sec', 'secs', 'second', 'seconds'], dimension: 'time', toBase: 1 },
  { symbol: 'min', aliases: ['min', 'mins', 'minute', 'minutes'], dimension: 'time', toBase: 60 },
  { symbol: 'h', aliases: ['h', 'hr', 'hrs', 'hour', 'hours'], dimension: 'time', toBase: 3600 },
  { symbol: 'day', aliases: ['d', 'day', 'days'], dimension: 'time', toBase: 86400 },
  { symbol: 'week', aliases: ['wk', 'wks', 'week', 'weeks'], dimension: 'time', toBase: 604800 },
  { symbol: 'month', aliases: ['mo', 'mos', 'month', 'months'], dimension: 'time', toBase: 2629746 }, // average Gregorian month (30.436875d)
  { symbol: 'year', aliases: ['yr', 'yrs', 'year', 'years'], dimension: 'time', toBase: 31556952 }, // average Gregorian year (365.2425d)

  // Data (base: B)
  { symbol: 'b', aliases: ['bit', 'bits'], dimension: 'data', toBase: 0.125 },
  { symbol: 'B', aliases: ['B', 'byte', 'bytes'], dimension: 'data', toBase: 1 },
  { symbol: 'KB', aliases: ['KB', 'kB', 'kb', 'kilobyte', 'kilobytes'], dimension: 'data', toBase: 1e3 },
  { symbol: 'MB', aliases: ['MB', 'mb', 'megabyte', 'megabytes'], dimension: 'data', toBase: 1e6 },
  { symbol: 'GB', aliases: ['GB', 'gb', 'gigabyte', 'gigabytes'], dimension: 'data', toBase: 1e9 },
  { symbol: 'TB', aliases: ['TB', 'tb', 'terabyte', 'terabytes'], dimension: 'data', toBase: 1e12 },
  { symbol: 'PB', aliases: ['PB', 'pb', 'petabyte', 'petabytes'], dimension: 'data', toBase: 1e15 },
  { symbol: 'KiB', aliases: ['KiB', 'kib'], dimension: 'data', toBase: 1024 },
  { symbol: 'MiB', aliases: ['MiB', 'mib'], dimension: 'data', toBase: 1024 ** 2 },
  { symbol: 'GiB', aliases: ['GiB', 'gib'], dimension: 'data', toBase: 1024 ** 3 },
  { symbol: 'TiB', aliases: ['TiB', 'tib'], dimension: 'data', toBase: 1024 ** 4 },
  { symbol: 'Mbps', aliases: ['Mbps', 'mbps'], dimension: 'data', toBase: 1e6 / 8 }, // handled specially in lookupCompoundUnit

  // Volume (base: L)
  { symbol: 'mL', aliases: ['ml', 'mL', 'milliliter', 'milliliters', 'millilitre', 'millilitres'], dimension: 'volume', toBase: 0.001 },
  { symbol: 'L', aliases: ['l', 'L', 'liter', 'liters', 'litre', 'litres'], dimension: 'volume', toBase: 1 },
  { symbol: 'gal', aliases: ['gal', 'gallon', 'gallons'], dimension: 'volume', toBase: 3.785411784 },
  { symbol: 'qt', aliases: ['qt', 'quart', 'quarts'], dimension: 'volume', toBase: 0.946352946 },
  { symbol: 'pt', aliases: ['pt', 'pint', 'pints'], dimension: 'volume', toBase: 0.473176473 },
  { symbol: 'cup', aliases: ['cup', 'cups'], dimension: 'volume', toBase: 0.2365882365 },
  { symbol: 'floz', aliases: ['floz', 'fl_oz'], dimension: 'volume', toBase: 0.02957352956 },
  { symbol: 'tbsp', aliases: ['tbsp', 'tablespoon', 'tablespoons'], dimension: 'volume', toBase: 0.01478676478 },
  { symbol: 'tsp', aliases: ['tsp', 'teaspoon', 'teaspoons'], dimension: 'volume', toBase: 0.00492892159 },

  // Area (base: m²)
  { symbol: 'cm²', aliases: ['cm2', 'cm²', 'sqcm'], dimension: 'area', toBase: 1e-4 },
  { symbol: 'm²', aliases: ['m2', 'm²', 'sqm'], dimension: 'area', toBase: 1 },
  { symbol: 'km²', aliases: ['km2', 'km²', 'sqkm'], dimension: 'area', toBase: 1e6 },
  { symbol: 'ft²', aliases: ['ft2', 'ft²', 'sqft'], dimension: 'area', toBase: 0.09290304 },
  { symbol: 'acre', aliases: ['acre', 'acres'], dimension: 'area', toBase: 4046.8564224 },
  { symbol: 'ha', aliases: ['ha', 'hectare', 'hectares'], dimension: 'area', toBase: 10000 },

  // Energy (base: J)
  { symbol: 'J', aliases: ['J', 'joule', 'joules'], dimension: 'energy', toBase: 1 },
  { symbol: 'kJ', aliases: ['kJ', 'kj', 'kilojoule', 'kilojoules'], dimension: 'energy', toBase: 1000 },
  { symbol: 'MJ', aliases: ['MJ', 'megajoule', 'megajoules'], dimension: 'energy', toBase: 1e6 },
  { symbol: 'cal', aliases: ['cal', 'calorie', 'calories'], dimension: 'energy', toBase: 4.184 },
  { symbol: 'kcal', aliases: ['kcal', 'kilocalorie', 'kilocalories'], dimension: 'energy', toBase: 4184 },
  { symbol: 'Wh', aliases: ['Wh', 'wh'], dimension: 'energy', toBase: 3600 },
  { symbol: 'kWh', aliases: ['kWh', 'kwh'], dimension: 'energy', toBase: 3.6e6 },

  // Power (base: W)
  { symbol: 'W', aliases: ['W', 'watt', 'watts'], dimension: 'power', toBase: 1 },
  { symbol: 'kW', aliases: ['kW', 'kw', 'kilowatt', 'kilowatts'], dimension: 'power', toBase: 1000 },
  { symbol: 'MW', aliases: ['MW', 'megawatt', 'megawatts'], dimension: 'power', toBase: 1e6 },
  { symbol: 'hp', aliases: ['hp', 'horsepower'], dimension: 'power', toBase: 745.699872 },

  // Pressure (base: Pa)
  { symbol: 'Pa', aliases: ['Pa', 'pascal', 'pascals'], dimension: 'pressure', toBase: 1 },
  { symbol: 'kPa', aliases: ['kPa', 'kpa'], dimension: 'pressure', toBase: 1000 },
  { symbol: 'bar', aliases: ['bar', 'bars'], dimension: 'pressure', toBase: 1e5 },
  { symbol: 'psi', aliases: ['psi'], dimension: 'pressure', toBase: 6894.7572931783 },
  { symbol: 'atm', aliases: ['atm'], dimension: 'pressure', toBase: 101325 },

  // Angle (base: rad)
  { symbol: '°', aliases: ['°', 'deg', 'degs', 'degree', 'degrees'], dimension: 'angle', toBase: Math.PI / 180 },
  { symbol: 'rad', aliases: ['rad', 'rads', 'radian', 'radians'], dimension: 'angle', toBase: 1 },

  // Temperature (affine, base: K)
  {
    symbol: '°C',
    aliases: ['°C', '°c', 'celsius', 'degC', 'C'],
    dimension: 'temperature',
    toBase: 1,
    affine: {
      toKelvin: (c) => c + 273.15,
      fromKelvin: (k) => k - 273.15,
    },
  },
  {
    symbol: '°F',
    aliases: ['°F', '°f', 'fahrenheit', 'degF', 'F'],
    dimension: 'temperature',
    toBase: 1,
    affine: {
      toKelvin: (f) => ((f - 32) * 5) / 9 + 273.15,
      fromKelvin: (k) => ((k - 273.15) * 9) / 5 + 32,
    },
  },
  {
    symbol: 'K',
    aliases: ['K', 'kelvin'],
    dimension: 'temperature',
    toBase: 1,
    affine: {
      toKelvin: (k) => k,
      fromKelvin: (k) => k,
    },
  },
];

// Compound named unit aliases -> { dims, scale (base units), symbol }
interface CompoundUnitSpec {
  symbol: string;
  dims: DimensionMap;
  toBase: number;
}

const COMPOUND_UNIT_ALIASES: Record<string, CompoundUnitSpec> = {
  kph: { symbol: 'km/h', dims: { length: 1, time: -1 }, toBase: 1000 / 3600 },
  kmh: { symbol: 'km/h', dims: { length: 1, time: -1 }, toBase: 1000 / 3600 },
  mph: { symbol: 'mph', dims: { length: 1, time: -1 }, toBase: 1609.344 / 3600 },
  kn: { symbol: 'kn', dims: { length: 1, time: -1 }, toBase: 1852 / 3600 },
  knot: { symbol: 'kn', dims: { length: 1, time: -1 }, toBase: 1852 / 3600 },
  knots: { symbol: 'kn', dims: { length: 1, time: -1 }, toBase: 1852 / 3600 },
  mbps: { symbol: 'Mbps', dims: { data: 1, time: -1 }, toBase: 1e6 / 8 },
  kbps: { symbol: 'kbps', dims: { data: 1, time: -1 }, toBase: 1e3 / 8 },
  gbps: { symbol: 'Gbps', dims: { data: 1, time: -1 }, toBase: 1e9 / 8 },
};

const EXACT_ALIAS_MAP = new Map<string, UnitDef>();
const LOWER_ALIAS_MAP = new Map<string, UnitDef>();

for (const def of UNIT_DEFS) {
  for (const alias of def.aliases) {
    EXACT_ALIAS_MAP.set(alias, def);
    if (!LOWER_ALIAS_MAP.has(alias.toLowerCase())) {
      LOWER_ALIAS_MAP.set(alias.toLowerCase(), def);
    }
  }
}

export function lookupUnit(name: string): UnitDef | undefined {
  if (!name) return undefined;
  // Exact match handles case-sensitive differences like B (byte) vs b (bit), C vs c, F vs f
  const exact = EXACT_ALIAS_MAP.get(name);
  if (exact) return exact;
  // Prevent single-letter variable collisions on ambiguous lowercase symbols unless exact
  if (name.length === 1 && (name === 'c' || name === 'f' || name === 'b' || name === 't' || name === 'd' || name === 's' || name === 'm' || name === 'g' || name === 'h' || name === 'l')) {
    return EXACT_ALIAS_MAP.get(name);
  }
  return LOWER_ALIAS_MAP.get(name.toLowerCase());
}

/** Strict unit lookup for highlighter and implicit unit suffix recognition (avoids grabbing common variable names like 'e', 'i', 'c', 'f') */
export function isKnownUnitToken(name: string): boolean {
  if (!name) return false;
  if (name.includes('/')) {
    const parts = name.split('/');
    if (parts.length === 2 && lookupUnit(parts[0]) && lookupUnit(parts[1])) {
      return true;
    }
  }
  if (COMPOUND_UNIT_ALIASES[name.toLowerCase()]) return true;
  if (name === 'C' || name === 'F') return false; // only treat with ° or explicit conversion
  return lookupUnit(name) !== undefined;
}

export function isDimensionless(dims: DimensionMap): boolean {
  for (const val of Object.values(dims)) {
    if (val && Math.abs(val) > 1e-9) return false;
  }
  return true;
}

export function sameDimensions(a: DimensionMap, b: DimensionMap): boolean {
  const keys = new Set<DimensionName>([
    ...(Object.keys(a) as DimensionName[]),
    ...(Object.keys(b) as DimensionName[]),
  ]);
  for (const k of keys) {
    const av = a[k] ?? 0;
    const bv = b[k] ?? 0;
    if (Math.abs(av - bv) > 1e-9) return false;
  }
  return true;
}

export function cleanDims(dims: DimensionMap): DimensionMap {
  const out: DimensionMap = {};
  for (const [k, v] of Object.entries(dims) as Array<[DimensionName, number]>) {
    if (v && Math.abs(v) > 1e-9) {
      out[k] = v;
    }
  }
  return out;
}

export function multiplyDims(a: DimensionMap, b: DimensionMap): DimensionMap {
  const out: DimensionMap = { ...a };
  for (const [k, v] of Object.entries(b) as Array<[DimensionName, number]>) {
    out[k] = (out[k] ?? 0) + v;
  }
  return cleanDims(out);
}

export function divideDims(a: DimensionMap, b: DimensionMap): DimensionMap {
  const out: DimensionMap = { ...a };
  for (const [k, v] of Object.entries(b) as Array<[DimensionName, number]>) {
    out[k] = (out[k] ?? 0) - v;
  }
  return cleanDims(out);
}

export function formatDimsSymbol(dims: DimensionMap): string {
  const num: string[] = [];
  const den: string[] = [];
  for (const [dim, exp] of Object.entries(dims) as Array<[DimensionName, number]>) {
    if (!exp || Math.abs(exp) < 1e-9) continue;
    const sym = BASE_UNIT_SYMBOL[dim];
    const absExp = Math.abs(exp);
    const label = Math.abs(absExp - 1) < 1e-9 ? sym : `${sym}^${Number(absExp.toFixed(3))}`;
    if (exp > 0) num.push(label);
    else den.push(label);
  }
  if (num.length === 0 && den.length === 0) return '';
  if (den.length === 0) return num.join('·');
  if (num.length === 0) return `1/${den.join('·')}`;
  return `${num.join('·')}/${den.join('·')}`;
}

export interface ParsedUnitSpec {
  symbol: string;
  dims: DimensionMap;
  toBase: number;
  temperatureUnit?: 'C' | 'F' | 'K';
}

export function parseUnitSpec(raw: string): ParsedUnitSpec | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  // Compound alias (kph, mph, Mbps, etc.)
  const compound = COMPOUND_UNIT_ALIASES[trimmed.toLowerCase()];
  if (compound) {
    return {
      symbol: compound.symbol,
      dims: { ...compound.dims },
      toBase: compound.toBase,
    };
  }

  // Rate format: unit1/unit2 (e.g. MB/s, kg/day, km/h)
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/');
    if (parts.length === 2) {
      const n = lookupUnit(parts[0].trim());
      const d = lookupUnit(parts[1].trim());
      if (n && d && !n.affine && !d.affine) {
        const dims = divideDims({ [n.dimension]: 1 }, { [d.dimension]: 1 });
        return {
          symbol: `${n.symbol}/${d.symbol}`,
          dims,
          toBase: n.toBase / d.toBase,
        };
      }
    }
    return undefined;
  }

  const single = lookupUnit(trimmed);
  if (!single) return undefined;

  if (single.affine) {
    const tempUnit: 'C' | 'F' | 'K' =
      single.symbol === '°C' ? 'C' : single.symbol === '°F' ? 'F' : 'K';
    return {
      symbol: single.symbol,
      dims: { temperature: 1 },
      toBase: 1,
      temperatureUnit: tempUnit,
    };
  }

  return {
    symbol: single.symbol,
    dims: { [single.dimension]: 1 },
    toBase: single.toBase,
  };
}

export function makeScalarQuantity(value: number, isPercent = false): Quantity {
  return {
    value,
    baseValue: value,
    dims: {},
    displayUnit: isPercent ? '%' : '',
    displayScale: 1,
    isPercent,
  };
}

export function makeQuantity(value: number, unit: ParsedUnitSpec): Quantity {
  if (unit.temperatureUnit) {
    const def = lookupUnit(unit.symbol)!;
    const kelvin = def.affine!.toKelvin(value);
    return {
      value,
      baseValue: kelvin,
      dims: { temperature: 1 },
      displayUnit: unit.symbol,
      displayScale: 1,
      temperatureUnit: unit.temperatureUnit,
    };
  }
  return {
    value,
    baseValue: value * unit.toBase,
    dims: cleanDims(unit.dims),
    displayUnit: unit.symbol,
    displayScale: unit.toBase,
  };
}

export function convertQuantity(qty: Quantity, targetUnitRaw: string): Quantity {
  const target = parseUnitSpec(targetUnitRaw);
  if (!target) {
    throw new Error(`Unknown unit "${targetUnitRaw}".`);
  }

  // Affine temperature conversion
  if (qty.temperatureUnit && target.temperatureUnit) {
    const targetDef = lookupUnit(target.symbol)!;
    const converted = targetDef.affine!.fromKelvin(qty.baseValue);
    return {
      value: converted,
      baseValue: qty.baseValue,
      dims: { temperature: 1 },
      displayUnit: target.symbol,
      displayScale: 1,
      temperatureUnit: target.temperatureUnit,
    };
  }

  // Allow converting a plain dimensionless number into an angle/unit? No, require matching dims unless dimensionless->percent
  if (!sameDimensions(qty.dims, target.dims)) {
    const fromLabel = qty.displayUnit || 'dimensionless';
    throw new Error(`Cannot convert ${fromLabel} to ${target.symbol} (incompatible units).`);
  }

  return {
    value: qty.baseValue / target.toBase,
    baseValue: qty.baseValue,
    dims: cleanDims(target.dims),
    displayUnit: target.symbol,
    displayScale: target.toBase,
  };
}

function getNiceRateSymbol(dims: DimensionMap): { symbol: string; scale: number } {
  const keys = Object.keys(dims) as DimensionName[];
  if (keys.length === 1) {
    const dim = keys[0];
    if (dims[dim] === 1) {
      return { symbol: BASE_UNIT_SYMBOL[dim], scale: 1 };
    }
  }
  // Common friendly compound units
  if (dims.length === 1 && dims.time === -1 && keys.length === 2) {
    return { symbol: 'm/s', scale: 1 };
  }
  if (dims.data === 1 && dims.time === -1 && keys.length === 2) {
    return { symbol: 'MB/s', scale: 1e6 };
  }
  return { symbol: formatDimsSymbol(dims), scale: 1 };
}

export function addQuantities(a: Quantity, b: Quantity, subtract = false): Quantity {
  const sign = subtract ? -1 : 1;

  // Both dimensionless
  if (isDimensionless(a.dims) && isDimensionless(b.dims)) {
    const res = a.value + sign * b.value;
    return makeScalarQuantity(res, Boolean(a.isPercent && b.isPercent));
  }

  // Both temperature
  if (a.temperatureUnit && b.temperatureUnit) {
    if (subtract) {
      // difference between two temperatures in unit of a
      const diffK = a.baseValue - b.baseValue;
      const scale = a.temperatureUnit === 'F' ? 9 / 5 : 1;
      const val = diffK * scale;
      return {
        value: val,
        baseValue: diffK,
        dims: { temperature: 1 },
        displayUnit: a.displayUnit,
        displayScale: 1,
        temperatureUnit: a.temperatureUnit,
      };
    }
    const targetDef = lookupUnit(a.displayUnit)!;
    const sumK = a.baseValue + b.baseValue;
    return {
      value: targetDef.affine!.fromKelvin(sumK),
      baseValue: sumK,
      dims: { temperature: 1 },
      displayUnit: a.displayUnit,
      displayScale: 1,
      temperatureUnit: a.temperatureUnit,
    };
  }

  // Adding a plain number to a unit quantity keeps the unit
  if (isDimensionless(b.dims) && !isDimensionless(a.dims)) {
    if (a.temperatureUnit) {
      const nextVal = a.value + sign * b.value;
      const def = lookupUnit(a.displayUnit)!;
      return {
        value: nextVal,
        baseValue: def.affine!.toKelvin(nextVal),
        dims: { temperature: 1 },
        displayUnit: a.displayUnit,
        displayScale: 1,
        temperatureUnit: a.temperatureUnit,
      };
    }
    const nextVal = a.value + sign * b.value;
    return {
      value: nextVal,
      baseValue: nextVal * a.displayScale,
      dims: { ...a.dims },
      displayUnit: a.displayUnit,
      displayScale: a.displayScale,
    };
  }

  if (isDimensionless(a.dims) && !isDimensionless(b.dims)) {
    if (b.temperatureUnit) {
      const nextVal = a.value + sign * b.value;
      const def = lookupUnit(b.displayUnit)!;
      return {
        value: nextVal,
        baseValue: def.affine!.toKelvin(nextVal),
        dims: { temperature: 1 },
        displayUnit: b.displayUnit,
        displayScale: 1,
        temperatureUnit: b.temperatureUnit,
      };
    }
    const nextVal = a.value + sign * b.value;
    return {
      value: nextVal,
      baseValue: nextVal * b.displayScale,
      dims: { ...b.dims },
      displayUnit: b.displayUnit,
      displayScale: b.displayScale,
    };
  }

  if (!sameDimensions(a.dims, b.dims)) {
    throw new Error(
      `Cannot ${subtract ? 'subtract' : 'add'} ${a.displayUnit || 'value'} and ${b.displayUnit || 'value'} (incompatible units).`
    );
  }

  // NerdCalci convention: e.g. `10km + 500m` -> `10500 m` (uses base unit of the dimension when units differ, or keeps unit if identical)
  const baseSum = a.baseValue + sign * b.baseValue;
  if (a.displayUnit === b.displayUnit && a.displayScale === b.displayScale) {
    return {
      value: baseSum / a.displayScale,
      baseValue: baseSum,
      dims: { ...a.dims },
      displayUnit: a.displayUnit,
      displayScale: a.displayScale,
    };
  }

  const nice = getNiceRateSymbol(a.dims);
  return {
    value: baseSum / nice.scale,
    baseValue: baseSum,
    dims: { ...a.dims },
    displayUnit: nice.symbol,
    displayScale: nice.scale,
  };
}

export function multiplyQuantities(a: Quantity, b: Quantity): Quantity {
  if (isDimensionless(a.dims) && isDimensionless(b.dims)) {
    return makeScalarQuantity(a.value * b.value);
  }
  if (isDimensionless(a.dims)) {
    const val = a.value * b.value;
    return {
      ...b,
      value: val,
      baseValue: val * b.displayScale,
    };
  }
  if (isDimensionless(b.dims)) {
    const val = a.value * b.value;
    return {
      ...a,
      value: val,
      baseValue: val * a.displayScale,
    };
  }
  const dims = multiplyDims(a.dims, b.dims);
  const baseVal = a.baseValue * b.baseValue;
  if (isDimensionless(dims)) {
    return makeScalarQuantity(baseVal);
  }
  // Preserve human-friendly display unit when multiplying a rate by time (e.g. 50 MB/s * 10 s -> 500 MB)
  if (Object.keys(dims).length === 1) {
    const [dim] = Object.keys(dims) as DimensionName[];
    if (dims[dim] === 1) {
      // Check if either operand's numerator matches this dimension
      if (a.displayUnit.includes('/')) {
        const numUnit = lookupUnit(a.displayUnit.split('/')[0]);
        if (numUnit && numUnit.dimension === dim) {
          return {
            value: baseVal / numUnit.toBase,
            baseValue: baseVal,
            dims,
            displayUnit: numUnit.symbol,
            displayScale: numUnit.toBase,
          };
        }
      }
      if (b.displayUnit.includes('/')) {
        const numUnit = lookupUnit(b.displayUnit.split('/')[0]);
        if (numUnit && numUnit.dimension === dim) {
          return {
            value: baseVal / numUnit.toBase,
            baseValue: baseVal,
            dims,
            displayUnit: numUnit.symbol,
            displayScale: numUnit.toBase,
          };
        }
      }
    }
  }
  const nice = getNiceRateSymbol(dims);
  return {
    value: baseVal / nice.scale,
    baseValue: baseVal,
    dims,
    displayUnit: nice.symbol,
    displayScale: nice.scale,
  };
}

export function divideQuantities(a: Quantity, b: Quantity): Quantity {
  if (b.baseValue === 0 || b.value === 0) {
    throw new Error('Division by zero.');
  }
  if (isDimensionless(a.dims) && isDimensionless(b.dims)) {
    return makeScalarQuantity(a.value / b.value);
  }
  if (isDimensionless(b.dims)) {
    const val = a.value / b.value;
    return {
      ...a,
      value: val,
      baseValue: val * a.displayScale,
    };
  }
  const dims = divideDims(a.dims, b.dims);
  const baseVal = a.baseValue / b.baseValue;
  if (isDimensionless(dims)) {
    return makeScalarQuantity(baseVal);
  }

  // Friendly cancellation for common divisions: e.g. 100 km / 2 hours -> 50 km/h
  if (!isDimensionless(a.dims) && !isDimensionless(b.dims)) {
    const aKeys = Object.keys(a.dims) as DimensionName[];
    const bKeys = Object.keys(b.dims) as DimensionName[];
    if (aKeys.length === 1 && bKeys.length === 1 && a.dims[aKeys[0]] === 1 && b.dims[bKeys[0]] === 1) {
      const aUnit = lookupUnit(a.displayUnit);
      const bUnit = lookupUnit(b.displayUnit);
      if (aUnit && bUnit && !aUnit.affine && !bUnit.affine) {
        const rateScale = aUnit.toBase / bUnit.toBase;
        return {
          value: baseVal / rateScale,
          baseValue: baseVal,
          dims,
          displayUnit: `${aUnit.symbol}/${bUnit.symbol === 'hour' ? 'h' : bUnit.symbol}`,
          displayScale: rateScale,
        };
      }
    }
    // Data divided by rate (e.g. 500 MB / 25 MB/s -> 20 s)
    if (Object.keys(dims).length === 1 && dims.time === 1) {
      return {
        value: baseVal,
        baseValue: baseVal,
        dims,
        displayUnit: 's',
        displayScale: 1,
      };
    }
  }

  const nice = getNiceRateSymbol(dims);
  return {
    value: baseVal / nice.scale,
    baseValue: baseVal,
    dims,
    displayUnit: nice.symbol,
    displayScale: nice.scale,
  };
}

export const ALL_UNIT_NAMES: string[] = Array.from(
  new Set([
    ...UNIT_DEFS.flatMap((u) => [u.symbol, ...u.aliases.slice(0, 2)]),
    'km/h',
    'mph',
    'm/s',
    'MB/s',
    'KB/s',
    'GB/s',
    'kg/day',
    'L/h',
  ])
);
