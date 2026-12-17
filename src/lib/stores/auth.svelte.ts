import { isApiError } from '#lib/api/client.js';
import {
	fetchCurrentUser,
	loginAccount,
	logoutAccount,
	registerAccount,
	startDemo,
	type DemoSessionResult,
	type LoginPayload,
	type RegisterPayload,
	type UserProfile
} from '#lib/api/auth.js';
import { baselineStatus } from '#lib/stores/baseline.svelte.js';
import { checkin } from '#lib/stores/checkin.svelte.js';
import { consent } from '#lib/stores/consent.svelte.js';
import { productiveTime } from '#lib/stores/productiveTime.svelte.js';
import { workspace } from '#lib/stores/workspace.svelte.js';
import { logSession } from '#lib/utils/sessionLog.js';

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'guest';

/**
 * Pemisahan eksplisit mode sesi agar UI akun Demo, akun Pribadi (bukan demo),
 * dan pengunjung (guest) tidak pernah saling bertabrakan atau glitch saat render.
 */
export type SessionMode = 'resolving' | 'guest' | 'demo' | 'account';

class AuthStore {
	user = $state<UserProfile | null>(null);
	status = $state<AuthStatus>('idle');
	demoExpiresAt = $state<string | null>(null);
	hydrateError = $state<string | null>(null);

	isAuthenticated = $derived(this.user !== null);
	isDemo = $derived(Boolean(this.user?.isDemo));
	displayName = $derived(this.user?.displayName || 'Rani');

	sessionMode = $derived.by<SessionMode>(() => {
		if (this.status === 'authenticated' && this.user) {
			return this.user.isDemo ? 'demo' : 'account';
		}
		if (this.status === 'guest') {
			return 'guest';
		}
		// Belum tahu identitas: jangan pernah menebak demo/akun dari storage lama.
		return 'resolving';
	});

	isDemoAccount = $derived(this.sessionMode === 'demo');
	isPersonalAccount = $derived(this.sessionMode === 'account');
	isGuest = $derived(this.sessionMode === 'guest');
	isResolving = $derived(this.sessionMode === 'resolving');

	#inflightHydrate: Promise<UserProfile | null> | null = null;
	#listeningExpiry = false;

	init() {
		if (this.#listeningExpiry || typeof window === 'undefined') return;
		this.#listeningExpiry = true;
		window.addEventListener('mindscape:auth-expired', (event) => {
			const detail = (event as CustomEvent<{ reason?: string }>).detail;
			logSession('auth_expired_event', detail?.reason ?? 'unknown');
			if (!this.isAuthenticated) return;
			this.user = null;
			this.demoExpiresAt = null;
			this.status = 'guest';
			this.applyIdentity(null);
		});
	}

	/** Memulihkan sesi dari cookie (`GET /api/v1/me`, single-flight). */
	async hydrate(force = false): Promise<UserProfile | null> {
		if (!force && (this.status === 'authenticated' || this.status === 'guest')) {
			return this.user;
		}
		if (this.#inflightHydrate) return this.#inflightHydrate;

		this.status = 'loading';
		this.hydrateError = null;
		this.#inflightHydrate = (async () => {
			try {
				const profile = await fetchCurrentUser();
				logSession('hydrate_ok');
				this.user = profile;
				this.status = 'authenticated';
				this.hydrateError = null;
				this.applyIdentity(profile);
				return profile;
			} catch (err) {
				if (isApiError(err) && err.status === 401) {
					logSession('hydrate_guest', '401');
					this.user = null;
					this.demoExpiresAt = null;
					this.status = 'guest';
					this.hydrateError = null;
					this.applyIdentity(null);
					return null;
				}
				// Gangguan jaringan/sementara: jangan hapus sesi yang sedang aktif.
				const previousUser = this.user;
				logSession('hydrate_transient', isApiError(err) ? `${err.status}:${err.code}` : 'unknown');
				this.hydrateError =
					isApiError(err) && err.message
						? err.message
						: 'Gagal memulihkan sesi. Periksa koneksi lalu coba lagi.';
				if (previousUser) {
					this.user = previousUser;
					this.status = 'authenticated';
					return previousUser;
				}
				this.user = null;
				this.status = 'idle';
				this.applyIdentity(null);
				return null;
			} finally {
				this.#inflightHydrate = null;
			}
		})();

		return this.#inflightHydrate;
	}

	private applyIdentity(profile: UserProfile | null) {
		const userId = profile?.id ?? null;
		const isDemo = Boolean(profile?.isDemo);
		workspace.syncUser(userId);
		checkin.syncIdentity(userId, isDemo);
		baselineStatus.syncIdentity(userId, isDemo);
		consent.syncIdentity(userId, isDemo);
		productiveTime.syncIdentity(userId, isDemo);
	}

	setUser(profile: UserProfile | null) {
		this.hydrateError = null;
		this.user = profile;
		this.status = profile ? 'authenticated' : 'guest';
		this.applyIdentity(profile);
		if (!profile?.isDemo) {
			this.demoExpiresAt = null;
		}
	}

	async login(payload: LoginPayload): Promise<UserProfile> {
		const profile = await loginAccount(payload);
		this.setUser(profile);
		return profile;
	}

	async register(payload: RegisterPayload): Promise<UserProfile> {
		const profile = await registerAccount(payload);
		this.setUser(profile);
		return profile;
	}

	async startDemo(timezone?: string): Promise<DemoSessionResult> {
		const res = await startDemo(timezone);
		this.hydrateError = null;
		this.user = res.user;
		this.demoExpiresAt = res.expiresAt;
		this.status = 'authenticated';
		this.applyIdentity(res.user);
		return res;
	}

	async logout(): Promise<void> {
		logSession('logout_manual');
		this.hydrateError = null;
		try {
			await logoutAccount();
		} catch (err) {
			// Abaikan bila sesi sudah kedaluwarsa/dicabut di server.
			if (!isApiError(err) || (err.status !== 401 && err.status !== 404)) {
				throw err;
			}
		} finally {
			this.user = null;
			this.demoExpiresAt = null;
			this.status = 'guest';
			this.applyIdentity(null);
		}
	}
}

export const auth = new AuthStore();
