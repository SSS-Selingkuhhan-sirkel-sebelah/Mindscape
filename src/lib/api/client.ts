/**
 * HTTP client untuk Mindscape API (`/api/v1`) sesuai Postman collection:
 * - Cookie `ms_at` & `ms_rt` dikirim otomatis via `credentials: 'include'`.
 * - Saat menerima `401 TOKEN_EXPIRED`, otomatis memanggil `POST /auth/refresh`
 *   tepat sekali (terdeduplikasi untuk request paralel) lalu mengulang request.
 */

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

let inflightRefresh: Promise<boolean> | null = null;

async function refreshSessionOnce(): Promise<boolean> {
	if (inflightRefresh) return inflightRefresh;

	inflightRefresh = (async () => {
		try {
			const res = await fetch(`${getConfiguredBaseUrl()}/auth/refresh`, {
				method: 'POST',
				credentials: 'include'
			});
			return res.ok;
		} catch {
			return false;
		} finally {
			inflightRefresh = null;
		}
	})();

	return inflightRefresh;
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

	if (res.status === 401 && !options.skipAuthRefresh) {
		const errInfo = extractErrorPayload(res.status, parsed);
		if (errInfo.code === 'TOKEN_EXPIRED') {
			const refreshed = await refreshSessionOnce();
			if (refreshed) {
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
	}

	if (!res.ok) {
		const errInfo = extractErrorPayload(res.status, parsed);
		if (res.status === 401 && !options.skipAuthRefresh && typeof window !== 'undefined') {
			window.dispatchEvent(new CustomEvent('mindscape:auth-expired'));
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
