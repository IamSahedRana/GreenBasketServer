export function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function sumCents(values: number[]): number {
  return values.reduce((total, value) => total + toCents(value), 0);
}
