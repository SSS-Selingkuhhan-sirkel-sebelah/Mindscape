export type SessionMode = 'resolving' | 'guest' | 'demo' | 'account';

/** Data demo hanya boleh menjadi sumber tampilan untuk tamu atau sesi demo. */
export function demoDataAllowed(mode: SessionMode): boolean {
	return mode === 'guest' || mode === 'demo';
}

/** Kunci storage wajib terpisah per identitas agar akun tidak mewarisi data sesi lain. */
export function sessionStorageKey(base: string, userId: string | null, isDemo = false): string {
	if (!userId) return base;
	return `${base}:${isDemo ? 'demo' : 'account'}:${userId}`;
}
