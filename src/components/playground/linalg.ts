// Small dense linear-algebra helpers for the playground's custom robot.

/** Determinant of a square matrix (rows) by Gaussian elimination with partial pivoting. */
export function det(rows: readonly (readonly number[])[]): number {
  const n = rows.length;
  const m = rows.map((r) => r.slice());
  let d = 1;
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[piv][col])) piv = r;
    if (m[piv][col] === 0) return 0;
    if (piv !== col) {
      [m[col], m[piv]] = [m[piv], m[col]];
      d = -d;
    }
    d *= m[col][col];
    for (let r = col + 1; r < n; r++) {
      const f = m[r][col] / m[col][col];
      for (let c = col; c < n; c++) m[r][c] -= f * m[col][c];
    }
  }
  return d;
}

/** A·Bᵀ for matrices given as rows. */
export function mulABt(A: readonly (readonly number[])[], B: readonly (readonly number[])[]): number[][] {
  return A.map((a) => B.map((b) => a.reduce((s, v, k) => s + v * b[k], 0)));
}

/** Transpose of a matrix given as rows. */
export const transpose = (A: readonly (readonly number[])[]): number[][] =>
  A[0] ? A[0].map((_, c) => A.map((r) => r[c])) : [];
