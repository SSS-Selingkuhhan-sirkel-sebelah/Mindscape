/**
 * HTTP client untuk Mindscape API (`/api/v1`) sesuai Postman collection:
 * - Cookie `ms_at` & `ms_rt` dikirim otomatis via `credentials: 'include'`.
 * - Saat menerima `401 TOKEN_EXPIRED`, otomatis memanggil `POST /auth/refresh`
 *   tepat sekali (terdeduplikasi untuk request paralel) lalu mengulang request.
 */

import { logSession } from '#lib/utils/sessionLog.js';

export interface ApiErrorDetails {
	signal?: string;
	field?: string;
	retry_after?: number;
	[key: string]: unknown;
}

export class ApiError extends Error {
	readonly status: number;
	readonly code: string;
	readonly details?: ApiErrorDetails;

	constructor(status: number, code: string, message: string, details?: ApiErrorDetails) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.code = code;
		this.details = details;
	}
}

export interface ApiRequestOptions {
	method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
	body?: unknown;
	signal?: AbortSignal;
	/** Nonaktifkan auto-refresh (mis. saat memanggil `/auth/refresh` sendiri). */
	skipAuthRefresh?: boolean;
}

const DEFAULT_API_BASE_URL = 'https://api-mindscape.kicauorgspark.my.id/api/v1';

function getConfiguredBaseUrl(): string {
	const env = import.meta.env as Record<string, unknown>;
	const raw = typeof env.VITE_API_BASE_URL === 'string' ? env.VITE_API_BASE_URL.trim() : '';
	const normalized = raw ? (raw.endsWith('/') ? raw.slice(0, -1) : raw) : '';

	// Saat `vite dev` di localhost, backend menyetel cookie `SameSite=Lax`.
	// Bila `VITE_API_BASE_URL` menunjuk origin eksternal (https://...), gunakan proxy lokal `/api/v1`
	// (yang meneruskan ke API_PROXY_TARGET) agar cookie httpOnly `ms_at`/`ms_rt` tersimpan mulus.
	if (import.meta.env.DEV && typeof window !== 'undefined') {
		const isExternal = normalized.startsWith('http://') || normalized.startsWith('https://');
		if (!normalized || (isExternal && !normalized.startsWith(window.location.origin))) {
			return '/api/v1';
		}
	}

	if (normalized) return normalized;
	if (import.meta.env.DEV) return '/api/v1';
	return DEFAULT_API_BASE_URL;
}

export function getApiBaseUrl(): string {
	return getConfiguredBaseUrl();
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const STATUS_MESSAGES: Record<number, string> = {
	400: 'Permintaan belum sesuai. Periksa kembali isianmu.',
	401: 'Sesi kamu sudah berakhir. Silakan masuk kembali.',
	403: 'Kamu tidak punya akses ke bagian ini.',
	404: 'Data atau halaman yang diminta tidak ditemukan.',
	409: 'Data sudah berubah. Muat ulang halaman lalu coba lagi.',
	422: 'Data yang dikirim belum valid. Periksa kembali isianmu.',
	429: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.',
	500: 'Server Mindscape sedang bermasalah. Coba lagi beberapa saat.',
	502: 'Layanan Mindscape sedang tidak tersedia. Coba lagi sebentar.',
	503: 'Layanan sedang sibuk. Coba lagi beberapa saat.',
	504: 'Server terlalu lama merespons. Coba lagi.'
};

function friendlyMessage(status: number): string {
	if (STATUS_MESSAGES[status]) return STATUS_MESSAGES[status];
	if (status >= 500) return 'Layanan sedang bermasalah. Coba lagi beberapa saat.';
	return 'Permintaan gagal diproses. Coba lagi.';
}

function extractErrorPayload(
	status: number,
	parsed: unknown
): { code: string; message: string; details?: ApiErrorDetails } {
	if (isRecord(parsed) && isRecord(parsed.error)) {
		const err = parsed.error;
		const code = typeof err.code === 'string' && err.code ? err.code : `HTTP_${status}`;
		const backendMessage = typeof err.message === 'string' && err.message ? err.message : undefined;
		const details = isRecord(err.details) ? (err.details as ApiErrorDetails) : undefined;
		return {
			code,
			message: status >= 500 || !backendMessage ? friendlyMessage(status) : backendMessage,
			details
		};
	}

	if (isRecord(parsed) && typeof parsed.message === 'string' && parsed.message) {
		const code = typeof parsed.code === 'string' && parsed.code ? parsed.code : `HTTP_${status}`;
		return { code, message: status >= 500 ? friendlyMessage(status) : parsed.message };
	}

	return {
		code: status === 429 ? 'RATE_LIMITED' : `HTTP_${status}`,
		message: friendlyMessage(status)
	};
}

type RefreshOutcome = 'ok' | 'unauthorized' | 'network' | 'server' | 'timeout';

let inflightRefresh: Promise<RefreshOutcome> | null = null;

async function performRefresh(): Promise<RefreshOutcome> {
	logSession('refresh_start');
	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), 8000);
	try {
		const res = await fetch(`${getConfiguredBaseUrl()}/auth/refresh`, {
			method: 'POST',
			credentials: 'include',
			signal: controller.signal
		});
		if (res.ok) {
			logSession('refresh_ok');
			return 'ok';
		}
		if (res.status === 401 || res.status === 403) {
			logSession('refresh_unauthorized', `HTTP ${res.status}`);
			return 'unauthorized';
		}
		logSession('refresh_server', `HTTP ${res.status}`);
		return 'server';
	} catch (err) {
		const timedOut = err instanceof DOMException && err.name === 'AbortError';
		logSession(timedOut ? 'refresh_timeout' : 'refresh_network');
		return timedOut ? 'timeout' : 'network';
	} finally {
		clearTimeout(timeoutId);
	}
}

async function refreshSessionOnce(): Promise<RefreshOutcome> {
	if (inflightRefresh) return inflightRefresh;

	const run = (async () => {
		// Serialize refresh antar tab agar rotasi refresh token tidak saling mencabut.
		if (typeof navigator !== 'undefined' && 'locks' in navigator) {
			try {
				return await navigator.locks.request('mindscape-auth-refresh', () => performRefresh());
			} catch {
				return performRefresh();
			}
		}
		return performRefresh();
	})();

	inflightRefresh = run;
	try {
		return await run;
	} finally {
		inflightRefresh = null;
	}
}

async function parseJsonSafe(res: Response): Promise<unknown> {
	const text = await res.text();
	if (!text) return null;
	try {
		return JSON.parse(text) as unknown;
	} catch {
		return null;
	}
}

export async function apiRequest<T = unknown>(
	path: string,
	options: ApiRequestOptions = {}
): Promise<T> {
	const normalizedPath = path.startsWith('/') ? path : `/${path}`;
	const url = `${getConfiguredBaseUrl()}${normalizedPath}`;
	const method = options.method ?? 'GET';
	const headers: Record<string, string> = {};
	let body: string | undefined;

	if (options.body !== undefined) {
		headers['Content-Type'] = 'application/json';
		body = JSON.stringify(options.body);
	}

	const execute = () =>
		fetch(url, {
			method,
			credentials: 'include',
			headers,
			body,
			signal: options.signal
		});

	let res: Response;
	try {
		res = await execute();
	} catch (err) {
		if (err instanceof DOMException && err.name === 'AbortError') {
			throw new ApiError(0, 'ABORTED', 'Permintaan dibatalkan.');
		}
		throw new ApiError(
			0,
			'NETWORK_ERROR',
			'Tidak dapat terhubung ke server Mindscape. Periksa koneksi internet atau status server API.'
		);
	}

	let parsed = await parseJsonSafe(res);
	let refreshOutcome: RefreshOutcome | null = null;

	if (res.status === 401 && !options.skipAuthRefresh) {
		logSession('request_401', normalizedPath);
		refreshOutcome = await refreshSessionOnce();
		// Retry juga setelah refresh 401: bisa jadi tab lain baru merotasi cookie sesi.
		if (refreshOutcome === 'ok' || refreshOutcome === 'unauthorized') {
			try {
				res = await execute();
			} catch {
				throw new ApiError(
					0,
					'NETWORK_ERROR',
					'Koneksi terputus saat mengulang permintaan setelah menyegarkan sesi.'
				);
			}
			parsed = await parseJsonSafe(res);
		}
	}

	if (!res.ok) {
		const errInfo = extractErrorPayload(res.status, parsed);
		if (res.status === 401 && !options.skipAuthRefresh) {
			if (refreshOutcome === 'network' || refreshOutcome === 'timeout') {
				throw new ApiError(
					0,
					'NETWORK_ERROR',
					'Koneksi bermasalah saat memeriksa sesi. Sesi tidak dihapus; coba lagi sebentar.'
				);
			}
			if (refreshOutcome === 'server') {
				throw new ApiError(
					503,
					'REFRESH_UNAVAILABLE',
					'Layanan sesi sedang bermasalah. Coba lagi beberapa saat.'
				);
			}
			logSession('auth_expired', refreshOutcome ?? 'unauthorized');
			if (typeof window !== 'undefined') {
				window.dispatchEvent(
					new CustomEvent('mindscape:auth-expired', {
						detail: { reason: refreshOutcome ?? 'unauthorized' }
					})
				);
			}
		}
		throw new ApiError(res.status, errInfo.code, errInfo.message, errInfo.details);
	}

	if (isRecord(parsed) && 'data' in parsed) {
		return parsed.data as T;
	}

	return parsed as T;
}

export function isApiError(error: unknown): error is ApiError {
	return error instanceof ApiError;
}
