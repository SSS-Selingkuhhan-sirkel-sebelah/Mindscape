import { apiRequest } from './client.js';
import type { ConsentSignalKey, UserProfile } from './coach.js';

export type { UserProfile };

export interface RegisterPayload {
	email: string;
	password: string;
	displayName: string;
	timezone?: string;
	consents?: Partial<Record<ConsentSignalKey, boolean>>;
}

export interface LoginPayload {
	email: string;
	password: string;
}

export interface DemoSessionResult {
	user: UserProfile;
	synthetic: boolean;
	days: number;
	expiresAt: string | null;
	notice: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | null {
	for (const key of keys) {
		const val = obj[key];
		if (typeof val === 'string' && val.trim().length > 0) return val.trim();
	}
	return null;
}

function pickNumber(obj: Record<string, unknown>, keys: string[]): number | null {
	for (const key of keys) {
		const val = obj[key];
		if (typeof val === 'number' && Number.isFinite(val)) return val;
		if (typeof val === 'string' && val.trim() !== '') {
			const n = Number(val);
			if (Number.isFinite(n)) return n;
		}
	}
	return null;
}

export function detectUserTimezone(): string {
	try {
		const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
		if (tz && tz.trim().length > 0) return tz;
	} catch {
		// Abaikan di environment tanpa Intl timezone.
	}
	return 'Asia/Jakarta';
}

function normalizeUser(raw: unknown, fallbackDemo = false, fallbackTz = 'Asia/Jakarta'): UserProfile {
	const root = isRecord(raw) ? raw : {};
	const u = isRecord(root.user) ? root.user : root;
	return {
		id: pickString(u, ['id', 'user_id']) ?? '',
		displayName: pickString(u, ['display_name', 'name']) ?? (fallbackDemo ? 'Mode Demo' : 'Pengguna'),
		email: pickString(u, ['email']) ?? undefined,
		timezone: pickString(u, ['timezone']) ?? fallbackTz,
		isDemo: u.is_demo === true || fallbackDemo
	};
}

/** `POST /api/v1/auth/register` — Membuat akun asli + cookie `ms_at`/`ms_rt`. */
export async function registerAccount(input: RegisterPayload): Promise<UserProfile> {
	const tz = input.timezone || detectUserTimezone();
	const body: Record<string, unknown> = {
		email: input.email.trim(),
		password: input.password,
		display_name: input.displayName.trim(),
		timezone: tz
	};
	if (input.consents && Object.keys(input.consents).length > 0) {
		body.consents = input.consents;
	}

	const raw = await apiRequest<unknown>('/auth/register', {
		method: 'POST',
		body,
		skipAuthRefresh: true
	});
	return normalizeUser(raw, false, tz);
}

/** `POST /api/v1/auth/login` — Login akun asli + cookie `ms_at`/`ms_rt`. */
export async function loginAccount(input: LoginPayload): Promise<UserProfile> {
	const raw = await apiRequest<unknown>('/auth/login', {
		method: 'POST',
		body: {
			email: input.email.trim(),
			password: input.password
		},
		skipAuthRefresh: true
	});
	return normalizeUser(raw, false);
}

/** `POST /api/v1/auth/refresh` — Rotasi refresh token cookie `ms_rt`. */
export async function refreshSession(): Promise<void> {
	await apiRequest<unknown>('/auth/refresh', {
		method: 'POST',
		skipAuthRefresh: true
	});
}

/** `POST /api/v1/auth/logout` — Mencabut sesi refresh + menghapus cookie sesi. */
export async function logoutAccount(): Promise<void> {
	await apiRequest<unknown>('/auth/logout', {
		method: 'POST',
		skipAuthRefresh: true
	});
}

/** `POST /api/v1/demo/start` — Membuat sesi demo 30 hari + cookie `ms_at`/`ms_rt`. */
export async function startDemo(timezone?: string): Promise<DemoSessionResult> {
	const tz = timezone || detectUserTimezone();
	const raw = await apiRequest<unknown>('/demo/start', {
		method: 'POST',
		body: { timezone: tz },
		skipAuthRefresh: true
	});
	const root = isRecord(raw) ? raw : {};
	const demo = isRecord(root.demo) ? root.demo : {};
	return {
		user: normalizeUser(root, true, tz),
		synthetic: demo.synthetic !== false,
		days: pickNumber(demo, ['days']) ?? 30,
		expiresAt: pickString(demo, ['expires_at']),
		notice: pickString(demo, ['notice'])
	};
}

/** `GET /api/v1/me` — Memulihkan profil sesi aktif (otomatis refresh saat `401 TOKEN_EXPIRED`). */
export async function fetchCurrentUser(signal?: AbortSignal): Promise<UserProfile> {
	const raw = await apiRequest<unknown>('/me', { signal });
	return normalizeUser(raw, false);
}
