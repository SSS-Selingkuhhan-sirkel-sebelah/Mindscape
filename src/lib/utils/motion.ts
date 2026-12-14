/** Durasi animasi (ms) sesuai design.md; 0 bila pengguna meminta reduced motion. */
export const DURATION = { state: 120, drawer: 220 } as const;

export function prefersReducedMotion(): boolean {
	return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function motionSafe(ms: number): number {
	return prefersReducedMotion() ? 0 : ms;
}
