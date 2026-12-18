/** Sumber data yang dipakai halaman prediksi. */
export type DataSource = 'server' | 'server-early' | 'illustration' | 'error';

export interface DataSourceInput {
	sessionMode: 'resolving' | 'guest' | 'demo' | 'account';
	/** Status dari /forecast; null berarti belum ada respons. */
	forecastStatus: 'siap' | 'belum_cukup_data' | 'belum_ada_data' | null;
	/** /forecast gagal (bukan consent) pada refresh terakhir. */
	hasError: boolean;
	/** /forecast membalas 403 CONSENT_REQUIRED. */
	consentBlocked: boolean;
	/** ?state=learning. */
	qaLearning: boolean;
}

/**
 * Resolusi Sumber_Data sesuai tabel keputusan di design.md
 * (dievaluasi dari atas, baris pertama yang cocok menang):
 * 1. qaLearning → server-early
 * 2. consentBlocked → illustration (nilai forecast lama disembunyikan)
 * 3. status siap → server
 * 4. belum_cukup_data / belum_ada_data → server-early
 * 5. guest / demo → illustration
 * 6. hasError → error
 * 7. selain itu (account atau resolving sebelum respons pertama) → server-early
 */
export function resolveDataSource(input: DataSourceInput): DataSource {
	if (input.qaLearning) return 'server-early';
	if (input.consentBlocked) return 'illustration';
	if (input.forecastStatus === 'siap') return 'server';
	if (input.forecastStatus === 'belum_cukup_data' || input.forecastStatus === 'belum_ada_data') {
		return 'server-early';
	}
	if (input.sessionMode === 'guest' || input.sessionMode === 'demo') return 'illustration';
	if (input.hasError) return 'error';
	return 'server-early';
}
