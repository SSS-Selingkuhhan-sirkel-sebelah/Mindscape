<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Clock, GripVertical, Maximize2, RefreshCw, Minus, RotateCcw } from '@lucide/svelte';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import CheckinFlow from '#lib/components/checkin/CheckinFlow.svelte';
	import CheckinThanks from '#lib/components/checkin/CheckinThanks.svelte';
	import { isApiError } from '#lib/api/client.js';
	import {
		fetchActivityTags,
		fetchCheckins,
		recomputeInsights,
		upsertCheckin,
		type ActivityTagItem,
		type ApiCheckinItem
	} from '#lib/api/mindscape.js';
	import {
		CHECKIN_TAGS,
		DEMO_TODAY,
		formatIndonesianDate,
		formatShortDate
	} from '#lib/mock/demo.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { checkin } from '#lib/stores/checkin.svelte.js';
	import { safetyStore } from '#lib/stores/safety.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { evaluateCheckinPoints } from '#lib/utils/pointSystem.js';
	import {
		getHistoryWindow,
		resolveInitialPhase,
		toFormState,
		transitionPhase,
		type CardStep,
		type Phase,
		type SessionMode
	} from '#lib/utils/checkinFlow.js';
	import { formatNumber } from '#lib/utils/format.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';

	interface HistoryDay {
		date: string;
		label: string;
		mood: number;
		energy: number;
		subjectiveStress: number;
		sleepHours: number;
		tags: string[];
		note?: string;
	}

	const FALLBACK_TAGS: ActivityTagItem[] = CHECKIN_TAGS.map((label) => ({
		code: label,
		label,
		category: 'umum'
	}));

	function getLocalTodayIso(): string {
		const now = new Date();
		const y = now.getFullYear();
		const m = String(now.getMonth() + 1).padStart(2, '0');
		const d = String(now.getDate()).padStart(2, '0');
		return `${y}-${m}-${d}`;
	}

	function formatTimeHHMM(isoTimestamp?: string | null): string | null {
		if (!isoTimestamp) return null;
		const dt = new Date(isoTimestamp);
		if (Number.isNaN(dt.getTime())) return null;
		const hh = String(dt.getHours()).padStart(2, '0');
		const mm = String(dt.getMinutes()).padStart(2, '0');
		return `${hh}:${mm}`;
	}

	function deriveBedTimeFromSleep(hours: number, currentWake: string): string {
		const wakeMin = parseTimeMinutes(currentWake) ?? 6 * 60;
		const sleepMin = Math.round(Math.max(1, Math.min(18, hours)) * 60);
		let bedMin = (wakeMin - sleepMin) % (24 * 60);
		if (bedMin < 0) bedMin += 24 * 60;
		const bh = String(Math.floor(bedMin / 60)).padStart(2, '0');
		const bm = String(bedMin % 60).padStart(2, '0');
		return `${bh}:${bm}`;
	}

	function mapApiCheckinToDay(item: ApiCheckinItem): HistoryDay {
		return {
			date: item.checkin_date,
			label: formatShortDate(item.checkin_date),
			mood: Math.min(5, Math.max(1, Math.round(item.mood))),
			energy: item.energy != null ? Math.min(5, Math.max(1, Math.round(item.energy))) : 3,
			subjectiveStress:
				item.stress_self != null ? Math.min(5, Math.max(1, Math.round(item.stress_self))) : 3,
			sleepHours: item.sleep_hours != null ? Number(item.sleep_hours) : 7.0,
			tags: Array.isArray(item.tags) ? item.tags : [],
			note: item.note ?? undefined
		};
	}

	const isPersonalMode = $derived(auth.isPersonalAccount);
	const isDemoMode = $derived(auth.isDemoAccount);
	const isGuestMode = $derived(auth.isGuest);

	let mood = $state<number>(0);
	let energy = $state<number>(3);
	let subjectiveStress = $state<number>(3);
	let stressSlider = $state<number>(3);
	let bedTime = $state<string>('23:00');
	let wakeTime = $state<string>('06:30');
	let selectedTags = $state<string[]>([]);
	let note = $state<string>('');
	let formIdentity = $state<string | null>(null);
	let saving = $state(false);
	let updatedInSession = $state(false);
	let errorMsg = $state<string | undefined>(undefined);
	let inspectedIdx = $state<number>(6);

	let activityTags = $state<ActivityTagItem[]>(FALLBACK_TAGS);
	let usingServerTags = $state(false);
	let serverHistory = $state<HistoryDay[] | null>(null);
	let serverTodayIso = $state<string>(getLocalTodayIso());
	let serverUpdatedLabel = $state<string | null>(null);
	let loadingRemote = $state(false);
	let consentBlocked = $state(false);
	let consentMessage = $state<string | null>(null);
	let historyError = $state<string | null>(null);

	// Fase tampilan halaman (Req 7.1, 11.1-11.6)
	let phase = $state<Phase>('loading');
	let step = $state<CardStep>(1);
	let isUpdating = $state(false);
	let energyAnswered = $state(false);
	let serverLoaded = $state(false);
	let hasServerToday = $state(false);
	/** Check-in hari ini dari server (akun pribadi dan demo), sumber isian Update_Mode (Req 9.2). */
	let serverTodayItem = $state<ApiCheckinItem | null>(null);
	/** True setelah satu pemuatan selesai; pergantian identitas sesudahnya memicu muat ulang. */
	let initialLoadDone = false;

	/** `auth.sessionMode` juga punya `resolving`; selama itu halaman tetap di fase `loading`. */
	function currentSessionMode(): SessionMode | null {
		const m = auth.sessionMode;
		return m === 'resolving' ? null : m;
	}

	function syncPhase() {
		const mode = currentSessionMode();
		if (!mode) {
			phase = 'loading';
			return;
		}
		phase = resolveInitialPhase({
			mode,
			serverLoaded,
			hasServerToday,
			sessionDone: checkin.completedInSession
		});
		step = 1;
		isUpdating = false;
	}

	// Form hanya boleh diisi setelah identitas final. Mencegah nilai demo terkirim ke akun asli.
	$effect(() => {
		const key = `${auth.sessionMode}:${auth.user?.id ?? 'anon'}`;
		if (formIdentity === key) return;
		formIdentity = key;

		serverHistory = null;
		serverUpdatedLabel = null;
		updatedInSession = false;
		note = '';
		energyAnswered = false;
		serverLoaded = false;
		hasServerToday = false;
		serverTodayItem = null;

		if (auth.sessionMode === 'account') {
			mood = 0;
			energy = 3;
			subjectiveStress = 3;
			stressSlider = 3;
			bedTime = '23:00';
			wakeTime = '06:30';
			selectedTags = [];
		} else if (auth.sessionMode === 'demo' || auth.sessionMode === 'guest') {
			// Mood dibiarkan belum terpilih saat alur dimulai (Req 11.5, 11.9).
			mood = 0;
			energy = checkin.today.energy;
			subjectiveStress = checkin.today.subjectiveStress;
			stressSlider = checkin.today.subjectiveStress;
			bedTime = checkin.today.bedTime ?? '00:30';
			wakeTime = checkin.today.wakeTime ?? '06:00';
			selectedTags = [...checkin.today.tags];
		}

		untrack(() => {
			syncPhase();
			// Identitas berganti setelah pemuatan awal: muat ulang data untuk identitas baru.
			if (initialLoadDone) void hydrateAndLoad();
		});
	});

	const tagLabelMap = $derived(new Map(activityTags.map((t) => [t.code, t.label])));
	function getTagLabel(codeOrLabel: string): string {
		return tagLabelMap.get(codeOrLabel) ?? codeOrLabel;
	}

	// Akun pribadi (bukan demo) hanya menampilkan riwayat servernya sendiri — tidak pernah dicampur riwayat Rani.
	const displayHistory = $derived<HistoryDay[]>(
		isPersonalMode || isDemoMode ? (serverHistory ?? []) : checkin.last7Days
	);
	const latestDay = $derived<HistoryDay>(
		displayHistory[displayHistory.length - 1] ?? {
			date: isGuestMode ? DEMO_TODAY : serverTodayIso,
			label: formatShortDate(isGuestMode ? DEMO_TODAY : serverTodayIso),
			mood,
			energy,
			subjectiveStress,
			sleepHours: 7.0,
			tags: selectedTags
		}
	);
	const displayDateLabel = $derived(
		formatIndonesianDate(isGuestMode ? DEMO_TODAY : serverTodayIso)
	);
	const updatedTimeBadge = $derived(
		isPersonalMode || isDemoMode ? serverUpdatedLabel : checkin.today.updatedAt
	);

	async function refreshServerHistory(syncTodayForm = false): Promise<void> {
		const expectedUserId = auth.user?.id ?? null;
		let res: Awaited<ReturnType<typeof fetchCheckins>>;
		try {
			res = await fetchCheckins();
			historyError = null;
		} catch (err) {
			if ((auth.user?.id ?? null) !== expectedUserId) return;
			historyError = isApiError(err) ? err.message : 'Gagal memuat riwayat check-in. Coba lagi.';
			return;
		}
		if ((auth.user?.id ?? null) !== expectedUserId) return;
		const todayIso = res.to || getLocalTodayIso();
		serverTodayIso = todayIso;

		const sorted = [...res.checkins].sort((a, b) => a.checkin_date.localeCompare(b.checkin_date));
		const mapped = sorted.slice(-7).map(mapApiCheckinToDay);
		serverHistory = mapped;
		inspectedIdx = Math.max(0, mapped.length - 1);

		const todayItem = sorted.find((c) => c.checkin_date === todayIso);
		hasServerToday = Boolean(todayItem);
		serverTodayItem = todayItem ?? null;
		if (todayItem && syncTodayForm) {
			const serverMood = Math.min(5, Math.max(1, Math.round(todayItem.mood)));
			// Demo: Mood tetap belum terpilih, tidak diisi ulang dari server (Req 11.9).
			if (!auth.isDemoAccount) mood = serverMood;
			if (todayItem.energy != null) {
				energy = Math.min(5, Math.max(1, Math.round(todayItem.energy)));
			}
			if (todayItem.stress_self != null) {
				const st = Math.min(5, Math.max(1, Math.round(todayItem.stress_self)));
				subjectiveStress = st;
				stressSlider = st;
			}
			if (todayItem.sleep_hours != null && Number.isFinite(todayItem.sleep_hours)) {
				bedTime = deriveBedTimeFromSleep(todayItem.sleep_hours, wakeTime);
			}
			note = todayItem.note ?? '';
			selectedTags = Array.isArray(todayItem.tags) ? [...todayItem.tags] : [];
			updatedInSession = true;
			serverUpdatedLabel = formatTimeHHMM(todayItem.updated_at || todayItem.created_at);
			checkin.saveToday({
				mood: serverMood,
				energy,
				subjectiveStress,
				sleepHours: todayItem.sleep_hours ?? sleepCalc.hours,
				bedTime,
				wakeTime,
				tags: [...selectedTags]
			});
		} else if (!todayItem && syncTodayForm && usingServerTags) {
			const validCodes = new Set(activityTags.map((t) => t.code));
			selectedTags = selectedTags.filter((t) => validCodes.has(t));
			updatedInSession = false;
			serverUpdatedLabel = null;
		}
	}

	/** Tandai data selesai dimuat lalu hitung fase awal (Req 11.1-11.3). */
	function finishLoad() {
		serverLoaded = true;
		initialLoadDone = true;
		syncPhase();
	}

	async function hydrateAndLoad(): Promise<void> {
		await auth.hydrate();
		if (!auth.isAuthenticated) {
			finishLoad();
			return;
		}
		const expectedUserId = auth.user?.id ?? null;

		loadingRemote = true;
		consentBlocked = false;
		consentMessage = null;
		historyError = null;

		const [tagsRes, checkinsRes] = await Promise.allSettled([fetchActivityTags(), fetchCheckins()]);

		if (tagsRes.status === 'fulfilled' && tagsRes.value.length > 0) {
			activityTags = tagsRes.value;
			usingServerTags = true;
			const validCodes = new Set(tagsRes.value.map((t) => t.code));
			const labelToCode = new Map(tagsRes.value.map((t) => [t.label.toLowerCase(), t.code]));
			selectedTags = selectedTags
				.map((t) => (validCodes.has(t) ? t : labelToCode.get(t.toLowerCase())))
				.filter((t): t is string => Boolean(t));
		}

		if ((auth.user?.id ?? null) !== expectedUserId) {
			loadingRemote = false;
			// Sebelum pemuatan awal selesai, efek identitas tidak memicu muat ulang; ulangi di sini.
			if (!initialLoadDone) return hydrateAndLoad();
			return;
		}

		if (checkinsRes.status === 'fulfilled') {
			const res = checkinsRes.value;
			const todayIso = res.to || getLocalTodayIso();
			serverTodayIso = todayIso;

			const sorted = [...res.checkins].sort((a, b) => a.checkin_date.localeCompare(b.checkin_date));
			const mapped = sorted.slice(-7).map(mapApiCheckinToDay);
			serverHistory = mapped;
			inspectedIdx = Math.max(0, mapped.length - 1);

			const todayItem = sorted.find((c) => c.checkin_date === todayIso);
			hasServerToday = Boolean(todayItem);
			serverTodayItem = todayItem ?? null;
			if (todayItem) {
				const serverMood = Math.min(5, Math.max(1, Math.round(todayItem.mood)));
				// Demo: Mood tetap belum terpilih, tidak diisi ulang dari server (Req 11.9).
				if (!auth.isDemoAccount) mood = serverMood;
				if (todayItem.energy != null) {
					energy = Math.min(5, Math.max(1, Math.round(todayItem.energy)));
				}
				if (todayItem.stress_self != null) {
					const st = Math.min(5, Math.max(1, Math.round(todayItem.stress_self)));
					subjectiveStress = st;
					stressSlider = st;
				}
				if (todayItem.sleep_hours != null && Number.isFinite(todayItem.sleep_hours)) {
					bedTime = deriveBedTimeFromSleep(todayItem.sleep_hours, wakeTime);
				}
				note = todayItem.note ?? '';
				selectedTags = Array.isArray(todayItem.tags) ? [...todayItem.tags] : [];
				updatedInSession = true;
				serverUpdatedLabel = formatTimeHHMM(todayItem.updated_at || todayItem.created_at);
				checkin.saveToday({
					mood: serverMood,
					energy,
					subjectiveStress,
					sleepHours: todayItem.sleep_hours ?? sleepCalc.hours,
					bedTime,
					wakeTime,
					tags: [...selectedTags]
				});
			} else if (usingServerTags) {
				const validCodes = new Set(activityTags.map((t) => t.code));
				selectedTags = selectedTags.filter((t) => validCodes.has(t));
				updatedInSession = false;
				serverUpdatedLabel = null;
			}
		} else if (
			isApiError(checkinsRes.reason) &&
			checkinsRes.reason.status === 403 &&
			(checkinsRes.reason.code === 'CONSENT_REQUIRED' ||
				checkinsRes.reason.details?.signal === 'checkin_data')
		) {
			consentBlocked = true;
			consentMessage = checkinsRes.reason.message;
		} else {
			historyError = isApiError(checkinsRes.reason)
				? checkinsRes.reason.message
				: 'Gagal memuat riwayat check-in. Coba lagi.';
		}

		loadingRemote = false;
		finishLoad();
	}

	onMount(() => {
		void hydrateAndLoad();
	});

	// State floating window "Riwayat 7 Hari Terakhir" (bisa digeser ke mana saja & di-minimize)
	let winEl: HTMLElement | undefined = $state();
	let winMinimized = $state(true);
	let winDragging = $state(false);
	let winPos = $state<{ x: number; y: number } | null>(null);
	let winDragOffset = { x: 0, y: 0 };

	function clampWindowPosition() {
		if (!winEl || !winPos) return;
		const rect = winEl.getBoundingClientRect();
		const margin = 8;
		const maxX = Math.max(margin, window.innerWidth - rect.width - margin);
		const maxY = Math.max(margin, window.innerHeight - rect.height - margin);
		winPos = {
			x: Math.min(maxX, Math.max(margin, winPos.x)),
			y: Math.min(maxY, Math.max(margin, winPos.y))
		};
	}

	function startWindowDrag(e: PointerEvent) {
		if (e.button !== 0 && e.pointerType === 'mouse') return;
		if ((e.target as HTMLElement | null)?.closest('button')) return;
		if (!winEl) return;
		const rect = winEl.getBoundingClientRect();
		winPos = { x: rect.left, y: rect.top };
		winDragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
		winDragging = true;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}

	function moveWindowDrag(e: PointerEvent) {
		if (!winDragging || !winEl) return;
		const rect = winEl.getBoundingClientRect();
		const margin = 8;
		const maxX = Math.max(margin, window.innerWidth - rect.width - margin);
		const maxY = Math.max(margin, window.innerHeight - rect.height - margin);
		winPos = {
			x: Math.min(maxX, Math.max(margin, e.clientX - winDragOffset.x)),
			y: Math.min(maxY, Math.max(margin, e.clientY - winDragOffset.y))
		};
	}

	function endWindowDrag(e: PointerEvent) {
		if (!winDragging) return;
		winDragging = false;
		try {
			(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
		} catch {
			// Abaikan jika pointer sudah dilepas
		}
	}

	// Jendela Riwayat: 480 px saat `thanks`, 430 px selain itu (Req 8.3, 8.4)
	const historyWindow = $derived(getHistoryWindow(phase));

	// Buka otomatis hanya saat fase BERUBAH menjadi `thanks` (Req 8.1, 8.2).
	// Bila user meminimalkan sesudahnya, effect tidak memaksa buka ulang.
	let prevPhase: Phase | null = null;
	$effect(() => {
		const current = phase;
		const { autoOpen } = historyWindow;
		const enteredThanks = autoOpen && prevPhase !== current;
		prevPhase = current;
		if (!enteredThanks) return;
		untrack(() => {
			if (winMinimized) {
				winMinimized = false;
				requestAnimationFrame(clampWindowPosition);
			}
		});
	});

	function toggleWindowMinimize() {
		winMinimized = !winMinimized;
		requestAnimationFrame(clampWindowPosition);
	}

	function resetWindowPosition() {
		winPos = null;
	}

	// Efek "Air Tenang": aura warna super lembut yang bergeser sesuai mood (1=hangat amber → 5=sejuk teal)
	const ambientMoodBg = $derived.by(() => {
		if (mood <= 1)
			return 'radial-gradient(60% 50% at 50% 0%, rgba(217, 119, 6, 0.12), transparent 72%)';
		if (mood === 2)
			return 'radial-gradient(60% 50% at 50% 0%, rgba(217, 119, 6, 0.08), transparent 72%)';
		if (mood === 3)
			return 'radial-gradient(60% 50% at 50% 0%, rgba(2, 132, 199, 0.08), transparent 72%)';
		if (mood === 4)
			return 'radial-gradient(60% 50% at 50% 0%, rgba(2, 132, 199, 0.13), transparent 72%)';
		return 'radial-gradient(60% 50% at 50% 0%, rgba(20, 184, 166, 0.15), transparent 72%)';
	});

	const moodLabels = ['Berat', 'Kurang', 'Biasa', 'Cukup', 'Baik'];
	const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
	function shortWeekday(iso: string): string {
		const [y, m, d] = iso.split('-').map(Number);
		return DAY_SHORT[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
	}

	function moodDotColor(val: number): string {
		if (val >= 4) return 'bg-teal';
		if (val === 3) return 'bg-ocean';
		return 'bg-amber';
	}

	function parseTimeMinutes(hhmm: string): number | null {
		const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
		if (!match) return null;
		const h = Number(match[1]);
		const m = Number(match[2]);
		if (h < 0 || h > 23 || m < 0 || m > 59) return null;
		return h * 60 + m;
	}

	// Hitung durasi tidur otomatis dari jam tidur dan jam bangun (mendukung lintas tengah malam)
	const sleepCalc = $derived.by(() => {
		const bed = parseTimeMinutes(bedTime);
		const wake = parseTimeMinutes(wakeTime);
		if (bed === null || wake === null) {
			return { valid: false, hours: 0, label: 'Isi jam tidur & bangun' };
		}
		let diffMin = wake - bed;
		if (diffMin <= 0) diffMin += 24 * 60;
		diffMin = Math.max(60, Math.min(18 * 60, diffMin));

		const h = Math.floor(diffMin / 60);
		const m = diffMin % 60;
		const hours = Math.round((diffMin / 60) * 10) / 10;
		const label = m === 0 ? `${h} jam` : `${h} jam ${m} mnt`;

		return { valid: true, hours, label };
	});

	let enablingCheckinConsent = $state(false);
	async function handleEnableCheckinConsent() {
		if (enablingCheckinConsent) return;
		enablingCheckinConsent = true;
		const ok = await consent.saveKeyToApi('checkin', true);
		enablingCheckinConsent = false;
		if (ok) {
			consentBlocked = false;
			consentMessage = '';
			toast.push('Izin data check-in diaktifkan.', 'teal');
			await refreshServerHistory(true);
		} else {
			toast.push('Gagal mengaktifkan izin check-in. Coba dari Pusat Privasi.', 'amber');
		}
	}

	// Update_Mode: isi semua soal dengan data hari ini lalu buka Card 1 (Req 9.1, 9.2).
	function handleStartUpdate() {
		const serverItem = isPersonalMode || isDemoMode ? serverTodayItem : null;
		if (serverItem) {
			const form = toFormState({
				mood: serverItem.mood,
				energy: serverItem.energy,
				subjectiveStress: serverItem.stress_self,
				tags: serverItem.tags,
				note: serverItem.note
			});
			mood = form.mood;
			energy = form.energy;
			subjectiveStress = form.subjectiveStress;
			stressSlider = form.subjectiveStress;
			selectedTags = [...form.tags];
			note = form.note;
			// Server hanya menyimpan durasi tidur; jam bangun dipertahankan, jam tidur diturunkan.
			if (checkin.today.wakeTime) wakeTime = checkin.today.wakeTime;
			if (serverItem.sleep_hours != null && Number.isFinite(serverItem.sleep_hours)) {
				bedTime = deriveBedTimeFromSleep(serverItem.sleep_hours, wakeTime);
			}
		} else {
			// Tamu (atau data server belum tersedia): pakai simpanan lokal hari ini. Catatan tidak
			// disimpan di store lokal, jadi isian catatan sesi ini dipertahankan.
			const today = checkin.today;
			const form = toFormState({
				mood: today.mood,
				energy: today.energy,
				subjectiveStress: today.subjectiveStress,
				tags: today.tags,
				note
			});
			mood = form.mood;
			energy = form.energy;
			subjectiveStress = form.subjectiveStress;
			stressSlider = form.subjectiveStress;
			selectedTags = [...form.tags];
			note = form.note;
			if (today.bedTime) bedTime = today.bedTime;
			if (today.wakeTime) wakeTime = today.wakeTime;
		}
		energyAnswered = true;
		errorMsg = undefined;
		({ phase, step, isUpdating } = transitionPhase({ phase, step, isUpdating }, 'startUpdate'));
	}

	// Batal Update_Mode: kembali ke layar terima kasih tanpa menyimpan (Req 9.5).
	function handleCancelUpdate() {
		({ phase, step, isUpdating } = transitionPhase({ phase, step, isUpdating }, 'cancelUpdate'));
	}

	// Transisi fase setelah simpan berhasil: layar terima kasih, Card 1, keluar dari Update_Mode.
	function applySaveSuccess() {
		errorMsg = undefined;
		consentBlocked = false;
		consentMessage = null;
		({ phase, step, isUpdating } = transitionPhase({ phase, step, isUpdating }, 'saveSuccess'));
	}

	// Simpan gagal: tetap di Card 3 dengan isian utuh.
	function applySaveFailure() {
		({ phase, step, isUpdating } = transitionPhase({ phase, step, isUpdating }, 'saveFailure'));
	}

	async function submitCheckin() {
		if (auth.isResolving) {
			errorMsg = 'Tunggu sebentar, sesi akunmu sedang dipulihkan.';
			return;
		}
		if (auth.isPersonalAccount && loadingRemote) {
			errorMsg = 'Tunggu sebentar, data akunmu sedang dimuat.';
			return;
		}
		if (!mood) {
			errorMsg = 'Pilih suasana hatimu terlebih dahulu.';
			return;
		}
		if (!sleepCalc.valid) {
			errorMsg = 'Lengkapi jam tidur dan jam bangun terlebih dahulu.';
			return;
		}
		errorMsg = undefined;
		saving = true;

		if (auth.isAuthenticated) {
			try {
				const validSet = new Set(activityTags.map((t) => t.code));
				const selectedTagCodes = usingServerTags
					? selectedTags.filter((t) => validSet.has(t))
					: [...selectedTags];

				const res = await upsertCheckin({
					mood,
					energy,
					stress_self: subjectiveStress,
					sleep_hours: sleepCalc.hours,
					note: note.trim() ? note.trim() : undefined,
					tags: selectedTagCodes
				});

				checkin.saveToday({
					mood,
					energy,
					subjectiveStress,
					sleepHours: sleepCalc.hours,
					bedTime,
					wakeTime,
					tags: [...selectedTagCodes]
				});

				if (res.safety?.active) {
					safetyStore.setStatus(res.safety);
					saving = false;
					toast.push('Kami menyiapkan ruang bantuan tenang untukmu.', 'amber');
					await goto(resolve('/bantuan'));
					return;
				}

				const normalizedSaved: ApiCheckinItem = {
					...res.checkin,
					checkin_date: res.checkin.checkin_date || serverTodayIso,
					mood: res.checkin.mood ?? mood,
					energy: res.checkin.energy ?? energy,
					stress_self: res.checkin.stress_self ?? subjectiveStress,
					sleep_hours: res.checkin.sleep_hours ?? sleepCalc.hours,
					tags: Array.isArray(res.checkin.tags) ? res.checkin.tags : selectedTagCodes
				};
				workspace.upsertLocalCheckin(normalizedSaved);
				// Sumber Update_Mode berikutnya tetap terbaru walau refresh riwayat gagal.
				if (normalizedSaved.checkin_date === serverTodayIso) {
					serverTodayItem = {
						...normalizedSaved,
						note: normalizedSaved.note ?? (note.trim() ? note.trim() : null)
					};
				}
				void recomputeInsights()
					.then(() => (auth.user ? workspace.loadCore(auth.user.id, true) : undefined))
					.catch(() => undefined);

				const savedDay = mapApiCheckinToDay(normalizedSaved);

				// Perbarui riwayat 7 hari secara langsung lalu sinkronkan dari server
				const existing = serverHistory ?? [];
				const merged = [...existing.filter((d) => d.date !== savedDay.date), savedDay]
					.sort((a, b) => a.date.localeCompare(b.date))
					.slice(-7);
				serverHistory = merged;
				serverUpdatedLabel =
					formatTimeHHMM(res.checkin.updated_at || res.checkin.created_at) ||
					checkin.today.updatedAt;
				updatedInSession = true;
				inspectedIdx = Math.max(0, merged.length - 1);
				if (auth.isDemoAccount) checkin.markCompletedInSession();
				applySaveSuccess();

				try {
					await refreshServerHistory(false);
				} catch {
					// Riwayat lokal hasil simpan tetap dipertahankan bila refresh gagal sementara
				}

				toast.push(
					`Check-in tersimpan (tidur ${sleepCalc.label}) dan tren 7 hari diperbarui.`,
					'teal'
				);
			} catch (err) {
				if (
					isApiError(err) &&
					err.status === 403 &&
					(err.code === 'CONSENT_REQUIRED' || err.details?.signal === 'checkin_data')
				) {
					consentBlocked = true;
					consentMessage = err.message;
				} else {
					const msg = isApiError(err)
						? err.message
						: 'Gagal menyimpan check-in ke server. Coba lagi sebentar.';
					errorMsg = msg;
					toast.push(msg, 'amber');
				}
				applySaveFailure();
			} finally {
				saving = false;
			}
			return;
		}

		// Mode tamu (lokal)
		setTimeout(() => {
			checkin.saveToday({
				mood,
				energy,
				subjectiveStress,
				sleepHours: sleepCalc.hours,
				bedTime,
				wakeTime,
				tags: [...selectedTags]
			});
			saving = false;
			updatedInSession = true;
			inspectedIdx = Math.max(0, displayHistory.length - 1);
			checkin.markCompletedInSession();
			applySaveSuccess();
			toast.push(
				`Check-in tersimpan (tidur ${sleepCalc.label}) dan tren 7 hari diperbarui.`,
				'teal'
			);
		}, 280);
	}

	// Grafik SVG interaktif 7 hari (Mood & Stres subjektif, skala 1-5)
	const W = 640;
	const H = 166;
	const PAD = { top: 18, right: 20, bottom: 26, left: 28 };
	const innerW = W - PAD.left - PAD.right;
	const innerH = H - PAD.top - PAD.bottom;

	const xPos = (i: number, len: number) =>
		len <= 1 ? PAD.left + innerW / 2 : PAD.left + (i / (len - 1)) * innerW;
	const yPos = (v: number) => PAD.top + innerH - ((v - 1) / 4) * innerH;

	const moodPoints = $derived(
		displayHistory.map((d, i) => ({
			x: xPos(i, displayHistory.length),
			y: yPos(d.mood)
		}))
	);

	const moodPath = $derived(
		moodPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
	);

	const moodAreaPath = $derived.by(() => {
		if (moodPoints.length < 2) return '';
		const first = moodPoints[0];
		const last = moodPoints[moodPoints.length - 1];
		const baseY = PAD.top + innerH;
		return `${moodPath} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
	});

	const stressPath = $derived(
		displayHistory
			.map(
				(d, i) =>
					`${i === 0 ? 'M' : 'L'} ${xPos(i, displayHistory.length).toFixed(1)} ${yPos(d.subjectiveStress).toFixed(1)}`
			)
			.join(' ')
	);

	const safeInspectedIdx = $derived(
		displayHistory.length > 0 ? Math.min(inspectedIdx, displayHistory.length - 1) : 0
	);
	const inspectedDay = $derived(displayHistory[safeInspectedIdx] ?? null);
	const hitColWidth = $derived(displayHistory.length > 1 ? innerW / displayHistory.length : innerW);
	const chartGradId = $props.id();
</script>

<svelte:window onresize={clampWindowPosition} />

<svelte:head>
	<title>Check-in Harian · Mindscape</title>
</svelte:head>

<div class="relative mx-auto flex w-full max-w-[740px] flex-col gap-6 pb-24 sm:pb-20">
	<!-- Efek Air Tenang: lapisan aura warna halus bergeser mengikuti mood -->
	<div
		aria-hidden="true"
		class="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[420px] transition-[background] duration-700 ease-out"
		style:background={ambientMoodBg}
	></div>

	<!-- Header selaras Stitch -->
	<header class="relative z-10 flex flex-wrap items-end justify-between gap-3 pt-1">
		<div>
			<p class="font-metric text-xs text-ink-3">{displayDateLabel}</p>
			<h1
				class="font-display mt-1 text-[28px] leading-[34px] font-semibold tracking-[-0.02em] text-balance text-heading sm:text-display"
			>
				Bagaimana <AccentText>kondisimu</AccentText> hari ini?
			</h1>
		</div>

		{#if updatedInSession && updatedTimeBadge}
			<span
				class="font-metric inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-teal-subtle px-3.5 py-1.5 text-xs whitespace-nowrap text-teal shadow-soft"
			>
				<Clock class="size-3.5 shrink-0" aria-hidden="true" />
				<span>Diperbarui {updatedTimeBadge}</span>
			</span>
		{:else if loadingRemote}
			<span
				class="font-metric inline-flex items-center rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs whitespace-nowrap text-ink-3 shadow-soft"
			>
				Memuat riwayat…
			</span>
		{:else}
			<span
				class="font-metric inline-flex items-center rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs whitespace-nowrap text-ink-2 shadow-soft"
			>
				<span class="sm:hidden">~30 dtk</span>
				<span class="hidden sm:inline">~30 detik · Bisa diperbarui hari ini</span>
			</span>
		{/if}
	</header>

	{#if phase === 'loading'}
		<!-- Fase loading: hanya skeleton, tanpa Card maupun layar terima kasih (Req 11.1, 11.4) -->
		<div
			class="relative z-10 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-8"
			aria-busy="true"
		>
			<Skeleton lines={6} label="Memuat check-in hari ini" />
		</div>
	{:else if phase === 'flow'}
		<!-- Strip consent dan pesan error tampil di Card 3 milik CheckinFlow -->
		<div class="relative z-10">
			<CheckinFlow
				bind:mood
				bind:energy
				bind:subjectiveStress
				bind:stressSlider
				bind:bedTime
				bind:wakeTime
				bind:selectedTags
				bind:note
				bind:step
				bind:energyAnswered
				{isUpdating}
				{saving}
				{errorMsg}
				{consentBlocked}
				{consentMessage}
				{sleepCalc}
				{activityTags}
				onfinish={submitCheckin}
				oncancel={handleCancelUpdate}
				onenableconsent={handleEnableCheckinConsent}
			/>
		</div>
	{:else}
		<div class="relative z-10">
			<CheckinThanks onupdate={handleStartUpdate} />
		</div>
	{/if}

	<!-- Floating Window "Riwayat 7 Hari Terakhir" — terlihat dari awal, bisa digeser bebas & di-minimize -->
	<aside
		bind:this={winEl}
		aria-label="Riwayat 7 Hari Terakhir"
		style:left={winPos ? `${winPos.x}px` : undefined}
		style:top={winPos ? `${winPos.y}px` : undefined}
		style:--history-w="{historyWindow.widthPx}px"
		class="fixed z-40 flex flex-col overflow-hidden rounded-2xl border glass transition-[box-shadow,border-color] duration-200 max-sm:static max-sm:mt-4 max-sm:w-full max-sm:max-w-none print:static print:w-full print:shadow-none {winPos
			? ''
			: 'top-16 right-3 sm:top-5 sm:right-6'} {winMinimized
			? 'w-auto max-w-[calc(100vw-1.5rem)]'
			: 'w-[min(calc(100vw-1.5rem),var(--history-w))]'} {winDragging
			? 'border-ocean/50 shadow-deep ring-2 ring-ocean/20'
			: 'border-border-strong/80 shadow-lift'}"
	>
		<!-- Window Title Bar (area geser / drag handle) -->
		<div
			role="toolbar"
			tabindex="0"
			aria-label="Kontrol jendela Riwayat 7 Hari Terakhir"
			onpointerdown={startWindowDrag}
			onpointermove={moveWindowDrag}
			onpointerup={endWindowDrag}
			onpointercancel={endWindowDrag}
			ondblclick={toggleWindowMinimize}
			class="flex touch-none items-center justify-between gap-2.5 px-3.5 py-2.5 select-none {winMinimized
				? ''
				: 'border-b border-border bg-canvas/80'} {winDragging ? 'cursor-grabbing' : 'cursor-grab'}"
		>
			<div class="flex min-w-0 items-center gap-2">
				<GripVertical class="size-4 shrink-0 text-ink-3" aria-hidden="true" />
				<span class="size-2 shrink-0 rounded-full {moodDotColor(latestDay.mood)}" aria-hidden="true"
				></span>
				<h2 class="truncate text-[13px] font-semibold text-heading">Riwayat 7 Hari Terakhir</h2>
				{#if winMinimized && displayHistory.length > 0}
					<span
						class="font-metric hidden items-center rounded-full border border-border bg-canvas px-2 py-0.5 text-[11px] text-ink-2 sm:inline-flex"
					>
						Mood {latestDay.mood}/5 · {formatNumber(latestDay.sleepHours, 1)}j
					</span>
				{/if}
			</div>

			<div class="flex shrink-0 items-center gap-1">
				{#if winPos}
					<button
						type="button"
						onclick={resetWindowPosition}
						aria-label="Kembalikan posisi jendela ke sudut awal"
						title="Reset posisi"
						class="press inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-subtle hover:text-heading"
					>
						<RotateCcw class="size-3.5" aria-hidden="true" />
					</button>
				{/if}
				<button
					type="button"
					onclick={toggleWindowMinimize}
					aria-expanded={!winMinimized}
					aria-label={winMinimized
						? 'Buka jendela Riwayat 7 Hari'
						: 'Minimize jendela Riwayat 7 Hari'}
					title={winMinimized ? 'Perbesar' : 'Minimize'}
					class="press inline-flex size-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-ink-2 transition-colors hover:border-border-strong hover:bg-subtle hover:text-heading"
				>
					{#if winMinimized}
						<Maximize2 class="size-3.5" aria-hidden="true" />
					{:else}
						<Minus class="size-3.5" aria-hidden="true" />
					{/if}
				</button>
			</div>
		</div>

		{#if !winMinimized}
			<div
				transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
				class="flex max-h-[min(68dvh,500px)] flex-col gap-3.5 overflow-y-auto p-4"
			>
				{#if loadingRemote && !serverHistory}
					<div class="space-y-2 rounded-xl border border-border bg-canvas/70 p-3" aria-busy="true">
						<Skeleton lines={4} label="Memuat riwayat check-in" />
					</div>
				{:else if historyError}
					<div
						class="space-y-2 rounded-xl border border-amber/40 bg-amber-tint/50 p-3 text-xs text-ink-2"
					>
						<p>{historyError}</p>
						<Button
							variant="outline"
							shape="pill"
							size="md"
							icon={RefreshCw}
							onclick={() => void refreshServerHistory(true)}
						>
							Coba lagi
						</Button>
					</div>
				{:else if displayHistory.length === 0}
					<p
						class="rounded-xl border border-border bg-canvas/70 px-3.5 py-4 text-center text-xs leading-relaxed text-ink-2"
					>
						Belum ada riwayat check-in di akun ini. Simpan check-in pertamamu hari ini untuk mulai
						merekam tren 7 hari.
					</p>
				{:else}
					<div class="flex flex-wrap items-center justify-between gap-2">
						<p class="text-[11px] text-ink-3">Klik titik atau hari di bawah untuk inspeksi</p>
						<div class="flex items-center gap-3 text-[11px] text-ink-2">
							<span class="inline-flex items-center gap-1.5">
								<span class="h-0.5 w-3.5 rounded-full bg-teal"></span>
								Mood
							</span>
							<span class="inline-flex items-center gap-1.5">
								<span class="h-0.5 w-3.5 border-t-2 border-dashed border-amber"></span>
								Stres
							</span>
						</div>
					</div>

					<!-- Grafik tren 7 hari interaktif dengan .anim-draw & area lembut -->
					<div
						class="w-full overflow-hidden rounded-xl border border-border bg-canvas/70 px-1.5 pt-1.5 pb-1"
					>
						<svg
							viewBox="0 0 {W} {H}"
							class="h-auto w-full select-none"
							role="img"
							aria-label="Tren 7 hari terakhir: mood terbaru {latestDay.mood} dari 5, stres subjektif {latestDay.subjectiveStress} dari 5, tidur {formatNumber(
								latestDay.sleepHours,
								1
							)} jam."
						>
							<defs>
								<linearGradient id="{chartGradId}-mood" x1="0" y1="0" x2="0" y2="1">
									<stop offset="0%" stop-color="var(--teal)" stop-opacity="0.22" />
									<stop offset="100%" stop-color="var(--teal)" stop-opacity="0" />
								</linearGradient>
							</defs>

							<!-- Garis grid 1, 3, 5 -->
							{#each [1, 3, 5] as t (t)}
								<line
									x1={PAD.left}
									y1={yPos(t)}
									x2={W - PAD.right}
									y2={yPos(t)}
									stroke="var(--border)"
									stroke-width="1"
								/>
								<text
									x={PAD.left - 8}
									y={yPos(t) + 4}
									text-anchor="end"
									fill="var(--ink-3)"
									font-size="11"
									class="font-metric"
								>
									{t}
								</text>
							{/each}

							<!-- Garis panduan hari terpilih -->
							{#if displayHistory[safeInspectedIdx]}
								{@const activeX = xPos(safeInspectedIdx, displayHistory.length)}
								<line
									x1={activeX}
									y1={PAD.top - 4}
									x2={activeX}
									y2={PAD.top + innerH}
									stroke="var(--ocean)"
									stroke-opacity="0.35"
									stroke-width="1.5"
									stroke-dasharray="3 3"
								/>
							{/if}

							<!-- Area lembut di bawah garis Mood -->
							{#if moodAreaPath}
								<path d={moodAreaPath} fill="url(#{chartGradId}-mood)" />
							{/if}

							<!-- Garis Mood & Stres dengan animasi draw -->
							{#if displayHistory.length > 1}
								<path
									d={moodPath}
									fill="none"
									stroke="var(--teal)"
									stroke-width="2.5"
									stroke-linecap="round"
									stroke-linejoin="round"
									class="anim-draw"
									style="--len: 900"
								/>
								<path
									d={stressPath}
									fill="none"
									stroke="var(--amber)"
									stroke-width="2"
									stroke-dasharray="5 4"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							{/if}

							<!-- Titik data & area interaksi per hari -->
							{#each displayHistory as d, i (d.date)}
								{@const cx = xPos(i, displayHistory.length)}
								{@const cyMood = yPos(d.mood)}
								{@const cyStress = yPos(d.subjectiveStress)}
								{@const isSelected = i === safeInspectedIdx}

								{#if isSelected}
									<circle {cx} cy={cyMood} r="9" fill="var(--teal)" fill-opacity="0.16" />
									<circle {cx} cy={cyStress} r="8" fill="var(--amber)" fill-opacity="0.14" />
								{/if}

								<circle
									{cx}
									cy={cyMood}
									r={isSelected ? 5 : 3.5}
									fill="var(--surface)"
									stroke="var(--teal)"
									stroke-width={isSelected ? 2.5 : 2}
								/>
								<rect
									x={cx - (isSelected ? 4 : 3)}
									y={cyStress - (isSelected ? 4 : 3)}
									width={isSelected ? 8 : 6}
									height={isSelected ? 8 : 6}
									rx="1.5"
									fill="var(--surface)"
									stroke="var(--amber)"
									stroke-width={isSelected ? 2.25 : 2}
								/>
								<text
									x={cx}
									y={H - 6}
									text-anchor="middle"
									fill={isSelected ? 'var(--heading)' : 'var(--ink-3)'}
									font-size="11"
									font-weight={isSelected ? '600' : '400'}
									class="font-metric"
								>
									{d.label}
								</text>

								<!-- Kolom hit interaktif untuk hover & klik -->
								<rect
									x={cx - hitColWidth / 2}
									y={PAD.top - 8}
									width={hitColWidth}
									height={innerH + 30}
									fill="transparent"
									role="button"
									tabindex="0"
									aria-label="Inspeksi {d.label}: Mood {d.mood}/5, Stres {d.subjectiveStress}/5, Tidur {formatNumber(
										d.sleepHours,
										1
									)} jam"
									class="cursor-pointer outline-none"
									onmouseenter={() => (inspectedIdx = i)}
									onclick={() => (inspectedIdx = i)}
									onfocus={() => (inspectedIdx = i)}
									onkeydown={(e) => {
										if (e.key === 'Enter' || e.key === ' ') {
											e.preventDefault();
											inspectedIdx = i;
										}
									}}
								/>
							{/each}
						</svg>
					</div>

					<!-- Panel inspeksi hari terpilih -->
					{#if inspectedDay}
						{@const dayPts = evaluateCheckinPoints({
							filled: true,
							mood: inspectedDay.mood,
							energy: inspectedDay.energy,
							subjectiveStress: inspectedDay.subjectiveStress,
							sleepHours: inspectedDay.sleepHours,
							tags: inspectedDay.tags
						})}
						<div
							class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-subtle/60 px-3 py-2 text-[11px]"
						>
							<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
								<span class="font-metric font-semibold text-heading">
									{inspectedDay.label}
									{#if safeInspectedIdx === displayHistory.length - 1 && inspectedDay.date === (auth.isAuthenticated ? serverTodayIso : DEMO_TODAY)}
										<span class="text-ocean">(Hari ini)</span>
									{/if}
								</span>
								<span
									class="font-metric rounded-full border border-teal/35 bg-teal-subtle px-2 py-0.5 text-[10px] font-semibold text-teal"
								>
									{dayPts.earnedPoints}/{dayPts.maxPoints} pt
								</span>
								<span class="text-ink-3">·</span>
								<span class="font-metric text-ink-2">
									Mood <strong class="text-teal">{inspectedDay.mood}/5</strong>
								</span>
								<span class="text-ink-3">·</span>
								<span class="font-metric text-ink-2">
									Stres <strong class="text-amber-ink">{inspectedDay.subjectiveStress}/5</strong>
								</span>
								<span class="text-ink-3">·</span>
								<span class="font-metric text-ink-2">
									Tidur <strong class="text-heading">
										{formatNumber(inspectedDay.sleepHours, 1)}j
									</strong>
								</span>
							</div>

							{#if inspectedDay.tags.length > 0}
								<div class="flex flex-wrap items-center gap-1">
									{#each inspectedDay.tags.slice(0, 2) as t (t)}
										<span
											class="rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] text-ink-2"
										>
											{getTagLabel(t)}
										</span>
									{/each}
								</div>
							{/if}
						</div>
					{/if}

					<!-- Strip kartu harian -->
					<div
						class="grid gap-1"
						style="grid-template-columns: repeat({Math.max(
							1,
							displayHistory.length
						)}, minmax(0, 1fr));"
					>
						{#each displayHistory as d, i (d.date)}
							{@const active = i === safeInspectedIdx}
							<button
								type="button"
								onmouseenter={() => (inspectedIdx = i)}
								onclick={() => (inspectedIdx = i)}
								aria-pressed={active}
								class="press flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-0.5 py-2 transition-colors duration-[var(--dur-state)] {active
									? 'border-ocean bg-subtle'
									: 'border-border bg-canvas hover:border-border-strong'}"
							>
								<span class="text-[10px] font-medium {active ? 'text-heading' : 'text-ink-3'}">
									{shortWeekday(d.date)}
								</span>
								<span
									class="size-2 rounded-full {moodDotColor(d.mood)}"
									title="Mood: {moodLabels[d.mood - 1] ?? d.mood}"
								></span>
								<span class="font-metric text-[10px] font-medium text-heading">
									{formatNumber(d.sleepHours, 1)}j
								</span>
							</button>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
	</aside>
</div>
