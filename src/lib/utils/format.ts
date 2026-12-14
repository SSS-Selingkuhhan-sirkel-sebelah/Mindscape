const cache = new Map<number, Intl.NumberFormat>();

/** Angka gaya Indonesia: desimal koma, mis. 5,5. */
export function formatNumber(value: number, digits = 1): string {
	let f = cache.get(digits);
	if (!f) {
		f = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: digits });
		cache.set(digits, f);
	}
	return f.format(value);
}

/** Simpangan baku bertanda, mis. +1,8σ. */
export function formatSigma(value: number): string {
	const sign = value > 0 ? '+' : value < 0 ? '−' : '';
	return `${sign}${formatNumber(Math.abs(value), 1)}σ`;
}
