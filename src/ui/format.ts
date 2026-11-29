const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const int = (value: number) => grouped.format(Math.round(value));

export function fixed(value: number, digits: number): string {
  return Number.isFinite(value) ? value.toFixed(digits) : '–';
}

/** A length in metres without trailing zeros: 0.5 m, 1 m, 0.25 m. */
export function metres(value: number): string {
  return `${Number(value.toFixed(2))} m`;
}

export function plural(count: number, word: string): string {
  return `${int(count)} ${word}${count === 1 ? '' : 's'}`;
}

/** "a", "a and b", "a, b and c". */
export function list(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Counts in a compact form for chart axes: 1k, 20M. */
export function compact(value: number): string {
  if (value >= 1e9) return `${Number((value / 1e9).toPrecision(3))}B`;
  if (value >= 1e6) return `${Number((value / 1e6).toPrecision(3))}M`;
  if (value >= 1e3) return `${Number((value / 1e3).toPrecision(3))}k`;
  return String(value);
}

/** The theoretical mean count, named where it has a name. */
export function nameCount(value: number, digits = 4): string {
  if (Math.abs(value - Math.E) < 1e-9) return `e = ${value.toFixed(digits)}`;
  if (Math.abs(value - Math.round(value)) < 1e-9) return `exactly ${Math.round(value)}`;
  return value.toFixed(digits);
}
