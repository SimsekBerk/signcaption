/** Word and character error rate with Turkish-correct lowercasing (I→ı, İ→i). Default toLowerCase() gets both wrong. */
export const normalise = (s: string): string =>
  s
    .normalize("NFC")
    .toLocaleLowerCase("tr-TR")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
export function distance<T>(a: T[], b: T[]): number {
  let prev = b.map((_, j) => j + 1);
  prev.unshift(0);
  a.forEach((x, i) => {
    const cur = [i + 1];
    b.forEach((y, j) => cur.push(Math.min(prev[j + 1]! + 1, cur[j]! + 1, prev[j]! + (x === y ? 0 : 1))));
    prev = cur;
  });
  return prev[b.length]!;
}
export const wer = (ref: string, hyp: string): number => {
  const r = normalise(ref).split(" ");
  const h = normalise(hyp);
  return distance(r, h ? h.split(" ") : []) / r.length;
};
export const cer = (ref: string, hyp: string): number => {
  const r = [...normalise(ref)];
  return distance(r, [...normalise(hyp)]) / r.length;
};
