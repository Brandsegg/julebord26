/** Number with a fixed number of decimals, Norwegian style (decimal comma). */
export function dec(n: number, digits = 1): string {
  return n.toFixed(digits).replace(".", ",");
}
