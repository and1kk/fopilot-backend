/**
 * Денежные суммы хранятся исключительно в копейках (целые числа).
 */
export type Kopiyky = number;

export function assertKopiyky(value: number): Kopiyky {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Expected safe integer kopiyky, got: ${value}`);
  }
  return value;
}

export function uahToKopiyky(uah: number): Kopiyky {
  return assertKopiyky(Math.round(uah * 100));
}

export function kopiykyToUah(kopiyky: Kopiyky): number {
  assertKopiyky(kopiyky);
  return kopiyky / 100;
}

export function addKopiyky(...amounts: Kopiyky[]): Kopiyky {
  return amounts.reduce((acc, amount) => assertKopiyky(acc + assertKopiyky(amount)), 0);
}

export function subtractKopiyky(a: Kopiyky, b: Kopiyky): Kopiyky {
  return assertKopiyky(assertKopiyky(a) - assertKopiyky(b));
}

/**
 * Вычисляет процент от суммы в копейках (например, 5% единого налога -> percent = 5).
 */
export function percentageKopiyky(amount: Kopiyky, percent: number): Kopiyky {
  assertKopiyky(amount);
  return assertKopiyky(Math.round((amount * percent) / 100));
}

export function formatUah(kopiyky: Kopiyky): string {
  const value = kopiykyToUah(kopiyky);
  return `${value.toFixed(2)} ₴`;
}
