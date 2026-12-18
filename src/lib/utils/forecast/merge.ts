import { isApiError } from '#lib/api/client.js';
import type { QuestsTodayData } from '#lib/api/coach.js';
import type { ApiForecastResponse, DashboardTodayResponse } from '#lib/api/mindscape.js';

/**
 * Status satu endpoint (`/forecast`, `/insights/today`, atau `/quests/today`)
 * setelah Refresh_Prediksi. Invarian: `consentSignal !== null` ⇒ `ok === false`.
 */
export interface EndpointState {
	ok: boolean;
	error: string | null;
	consentSignal: string | null;
	at: number | null;
}

export interface PrediksiData {
	forecast: ApiForecastResponse | null;
	dashboard: DashboardTodayResponse | null;
	quests: QuestsTodayData | null;
}

export interface PrediksiStatus {
	forecast: EndpointState;
	dashboard: EndpointState;
	quests: EndpointState;
}

export interface PrediksiState {
	data: PrediksiData;
	status: PrediksiStatus;
}

export interface PrediksiResults {
	forecast: PromiseSettledResult<ApiForecastResponse>;
	dashboard: PromiseSettledResult<DashboardTodayResponse>;
	quests: PromiseSettledResult<QuestsTodayData>;
}

const FALLBACK_CONSENT_SIGNAL = 'typing_dynamics';
const FALLBACK_ERROR_MESSAGE = 'Permintaan gagal diproses. Coba lagi.';

export function emptyEndpointState(): EndpointState {
	return { ok: false, error: null, consentSignal: null, at: null };
}

export function emptyPrediksiState(): PrediksiState {
	return {
		data: { forecast: null, dashboard: null, quests: null },
		status: {
			forecast: emptyEndpointState(),
			dashboard: emptyEndpointState(),
			quests: emptyEndpointState()
		}
	};
}

function isConsentRequired(reason: unknown): boolean {
	return isApiError(reason) && reason.status === 403 && reason.code === 'CONSENT_REQUIRED';
}

/** Sinyal consent dari `details.signal`, fallback `typing_dynamics` bila kosong. */
function consentSignalOf(reason: unknown): string {
	if (isApiError(reason)) {
		const signal = reason.details?.signal;
		if (typeof signal === 'string' && signal) return signal;
	}
	return FALLBACK_CONSENT_SIGNAL;
}

function errorMessageOf(reason: unknown): string {
	if (reason instanceof Error && reason.message) return reason.message;
	return FALLBACK_ERROR_MESSAGE;
}

/**
 * Endpoint sukses menimpa data dan menandai `ok`; endpoint gagal mempertahankan
 * data lama dan mengisi `error` atau `consentSignal` (403 CONSENT_REQUIRED).
 */
function mergeEndpoint<T>(
	prevData: T | null,
	result: PromiseSettledResult<T>,
	at: number
): { data: T | null; state: EndpointState } {
	if (result.status === 'fulfilled') {
		return { data: result.value, state: { ok: true, error: null, consentSignal: null, at } };
	}
	if (isConsentRequired(result.reason)) {
		return {
			data: prevData,
			state: { ok: false, error: null, consentSignal: consentSignalOf(result.reason), at }
		};
	}
	return {
		data: prevData,
		state: { ok: false, error: errorMessageOf(result.reason), consentSignal: null, at }
	};
}

/**
 * Menggabungkan hasil `Promise.allSettled` Refresh_Prediksi ke state sebelumnya.
 * Setiap endpoint dinilai hanya dari hasilnya sendiri: data sukses menimpa,
 * data gagal dipertahankan, dan `ok`/`error`/`consentSignal` diisi per endpoint.
 */
export function mergePrediksiResults(
	prev: PrediksiState,
	results: PrediksiResults,
	at: number = Date.now()
): PrediksiState {
	const forecast = mergeEndpoint(prev.data.forecast, results.forecast, at);
	const dashboard = mergeEndpoint(prev.data.dashboard, results.dashboard, at);
	const quests = mergeEndpoint(prev.data.quests, results.quests, at);
	return {
		data: { forecast: forecast.data, dashboard: dashboard.data, quests: quests.data },
		status: { forecast: forecast.state, dashboard: dashboard.state, quests: quests.state }
	};
}
