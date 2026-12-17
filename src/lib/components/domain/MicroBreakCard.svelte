<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		Activity,
		ArrowRight,
		Check,
		Clock,
		Eye,
		Leaf,
		LifeBuoy,
		Maximize2,
		MessageSquareHeart,
		Play,
		RotateCcw,
		Volume2,
		VolumeX,
		Wind,
		X
	} from '@lucide/svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import type { QuestAction, QuestItem, QuestStatus } from '#lib/api/coach.js';
	import { MICRO_BREAKS, type MicroBreakItem } from '#lib/mock/should.js';
	import { ambient } from '#lib/stores/ambient.svelte.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { calmModal } from '#lib/stores/calm.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { readCompletedSteps, writeCompletedSteps } from '#lib/utils/focusLocal.js';

	type Props = {
		/** banner = panggung editorial 2-kolom di Dashboard; compact = kartu ringkas di Focus Room */
		layout?: 'compact' | 'banner';
		/** Quest harian nyata dari `GET /quests/today` */
		remoteQuests?: QuestItem[];
		remoteLoaded?: boolean;
		onReload?: () => Promise<void> | void;
		/** Dijeda sementara karena mode ruang bantuan aktif (`paused_by_safety`) */
		pausedBySafety?: boolean;
		/** Handler aksi quest ke server (`mulai`, `selesai`, `nanti`, `lewati`) */
		onQuestRespond?: (
			logId: string,
			action: QuestAction
		) => Promise<boolean | void> | boolean | void;
		class?: string;
	};

	let {
		layout = 'compact',
		remoteQuests,
		remoteLoaded = false,
		onReload,
		pausedBySafety = false,
		onQuestRespond,
		class: className = ''
	}: Props = $props();

	const INHALE_SEC = 4;
	const HOLD_SEC = 2;
	const EXHALE_SEC = 6;
	const CYCLE_SEC = INHALE_SEC + HOLD_SEC + EXHALE_SEC;

	const RING_R = 42;
	const RING_C = 2 * Math.PI * RING_R;

	type ThemeId = MicroBreakItem['id'];

	type RitualMeta = {
		index: string;
		shortTitle: string;
		subtitle: string;
		headlineLead: string;
		headlineAccent: string;
		durationShort: string;
		accentTextClass: string;
		iconActiveClass: string;
		dotClass: string;
		ringStroke: string;
		icon: typeof Wind;
	};

	interface UnifiedItem {
		key: string;
		themeId: ThemeId;
		isRemote: boolean;
		logId?: string;
		title: string;
		shortTitle: string;
		subtitle: string;
		headlineLead: string;
		headlineAccent: string;
		durationSec: number;
		durationLabel: string;
		durationShort: string;
		instruction: string;
		why: string;
		remoteStatus?: QuestStatus;
		category?: string;
	}

	const RITUAL_META: Record<ThemeId, RitualMeta> = {
		napas: {
			index: '01',
			shortTitle: 'Napas tenang',
			subtitle: 'Pola 4-2-6 · bahu rileks',
			headlineLead: 'Napas tenang',
			headlineAccent: '1 menit.',
			durationShort: '1 mnt',
			accentTextClass: 'text-teal',
			iconActiveClass: 'border-teal/35 bg-teal-subtle text-teal',
			dotClass: 'bg-teal',
			ringStroke: 'var(--teal)',
			icon: Wind
		},
		mata: {
			index: '02',
			shortTitle: 'Istirahat mata',
			subtitle: 'Pandang jauh 6m · aturan 20-20-20',
			headlineLead: 'Istirahatkan mata',
			headlineAccent: 'sejenak.',
			durationShort: '20 dtk',
			accentTextClass: 'text-ocean',
			iconActiveClass: 'border-ocean/35 bg-subtle text-ocean',
			dotClass: 'bg-ocean',
			ringStroke: 'var(--ocean)',
			icon: Eye
		},
		regangan: {
			index: '03',
			shortTitle: 'Regangan bahu',
			subtitle: 'Putar bahu & lemaskan leher',
			headlineLead: 'Lepas tegang',
			headlineAccent: 'bahu & leher.',
			durationShort: '45 dtk',
			accentTextClass: 'text-amber-ink',
			iconActiveClass: 'border-amber/40 bg-amber-tint text-amber-ink',
			dotClass: 'bg-amber',
			ringStroke: 'var(--amber)',
			icon: Activity
		},
		refleksi: {
			index: '04',
			shortTitle: 'Refleksi singkat',
			subtitle: 'Ringankan satu beban pikiran',
			headlineLead: 'Satu jeda',
			headlineAccent: 'reflektif.',
			durationShort: '30 dtk',
			accentTextClass: 'text-teal',
			iconActiveClass: 'border-teal/35 bg-teal-subtle text-teal',
			dotClass: 'bg-teal',
			ringStroke: 'var(--teal)',
			icon: MessageSquareHeart
		}
	};

	function inferThemeId(quest: QuestItem): ThemeId {
		const hay = `${quest.category ?? ''} ${quest.title} ${quest.reason}`.toLowerCase();
		if (/(napas|nafas|breath|tenang|meditasi|relaks|tarik)/.test(hay)) return 'napas';
		if (/(mata|layar|20-20|visual|pandang|screen)/.test(hay)) return 'mata';
		if (/(regang|bahu|leher|jalan|gerak|minum|air|fisik|stretch|tubuh|berdiri)/.test(hay)) {
			return 'regangan';
		}
		return 'refleksi';
	}

	function parseDurationSeconds(label: string): number {
		const match = /(\d+)/.exec(label);
		if (!match) return 120;
		const val = Number(match[1]);
		if (!Number.isFinite(val) || val <= 0) return 120;
		if (/dtk|detik|sec/i.test(label)) {
			return Math.max(15, Math.min(600, val));
		}
		// Default menit → batasi maksimal 15 menit agar timer tetap ringan
		return Math.max(30, Math.min(900, val * 60));
	}

	let idx = $state(0);
	let mode = $state<'prompt' | 'active' | 'done'>('prompt');
	let leftSec = $state(0);
	let elapsedSec = $state(0);
	let completedKeys = $state<string[]>([]);
	let localRemoteStatuses = $state<Record<string, QuestStatus>>({});
	let respondingKeys = $state<Record<string, boolean>>({});
	let stepsStorageKey = $state<string | null>(null);
	let timer: ReturnType<typeof setInterval> | null = null;

	const usingRemote = $derived(Boolean(remoteQuests && remoteQuests.length > 0));
	const remoteEmpty = $derived(Boolean(remoteLoaded && !pausedBySafety && !usingRemote));

	function splitHeadline(title: string): { lead: string; accent: string } {
		const words = title.trim().split(/\s+/);
		if (words.length <= 2) {
			return { lead: words[0] ?? title, accent: words[1] ? `${words[1]}.` : '' };
		}
		const accentCount = words.length >= 4 && /^\d+$/.test(words[words.length - 2]) ? 2 : 1;
		return {
			lead: words.slice(0, -accentCount).join(' '),
			accent: `${words.slice(-accentCount).join(' ')}.`
		};
	}

	const items = $derived.by<UnifiedItem[]>(() => {
		if (usingRemote && remoteQuests) {
			// Deduplikasi quest dari server berdasarkan judul agar tidak muncul ganda di daftar
			const seen: string[] = [];
			const deduped = remoteQuests.filter((q) => {
				const norm = q.title.trim().toLowerCase();
				if (!norm || seen.includes(norm)) return false;
				seen.push(norm);
				return true;
			});

			if (deduped.length > 0) {
				const mappedRemote: UnifiedItem[] = deduped.map((q) => {
					const themeId = inferThemeId(q);
					const base = RITUAL_META[themeId];
					const { lead, accent } = splitHeadline(q.title);
					return {
						key: q.logId,
						themeId,
						isRemote: true,
						logId: q.logId,
						title: q.title,
						shortTitle: q.title,
						subtitle: base.subtitle,
						headlineLead: lead,
						headlineAccent: accent,
						durationSec: parseDurationSeconds(q.duration),
						durationLabel: q.duration,
						durationShort: q.duration,
						instruction: q.reason,
						why: 'Dipilih untuk menurunkan ketegangan ringan sesuai ritmemu hari ini.',
						remoteStatus: localRemoteStatuses[q.logId] ?? q.status,
						category: q.category
					};
				});

				// Lengkapi hingga 4 ritual seimbang agar panel kanan tetap penuh & simetris seperti desain demo.
				const usedThemes = new Set(mappedRemote.map((item) => item.themeId));
				const fillers: UnifiedItem[] = MICRO_BREAKS.filter((m) => !usedThemes.has(m.id)).map(
					(m) => {
						const base = RITUAL_META[m.id];
						return {
							key: `local-${m.id}`,
							themeId: m.id,
							isRemote: false,
							title: m.title,
							shortTitle: base.shortTitle,
							subtitle: base.subtitle,
							headlineLead: base.headlineLead,
							headlineAccent: base.headlineAccent,
							durationSec: m.durationSec,
							durationLabel: m.durationLabel,
							durationShort: base.durationShort,
							instruction: m.instruction,
							why: m.why
						};
					}
				);

				return [...mappedRemote, ...fillers].slice(0, 4);
			}
		}

		return MICRO_BREAKS.map((m) => {
			const base = RITUAL_META[m.id];
			return {
				key: m.id,
				themeId: m.id,
				isRemote: false,
				title: m.title,
				shortTitle: base.shortTitle,
				subtitle: base.subtitle,
				headlineLead: base.headlineLead,
				headlineAccent: base.headlineAccent,
				durationSec: m.durationSec,
				durationLabel: m.durationLabel,
				durationShort: base.durationShort,
				instruction: m.instruction,
				why: m.why
			};
		});
	});

	const safeIdx = $derived(items.length > 0 ? idx % items.length : 0);
	const current = $derived<UnifiedItem>(items[safeIdx] ?? items[0]);
	const meta = $derived(RITUAL_META[current.themeId]);
	const isBanner = $derived(layout === 'banner');

	function isItemDone(item: UnifiedItem): boolean {
		if (item.isRemote) {
			return item.remoteStatus === 'done' || completedKeys.includes(item.key);
		}
		return completedKeys.includes(item.key);
	}

	const doneCount = $derived(items.filter((it) => isItemDone(it)).length);
	const isCurrentDone = $derived(isItemDone(current));
	const allDone = $derived(items.length > 0 && items.every((it) => isItemDone(it)));
	const isResponding = $derived(Boolean(respondingKeys[current.key]));

	const progressRatio = $derived(
		current.durationSec > 0 ? Math.min(1, Math.max(0, elapsedSec / current.durationSec)) : 0
	);
	const ringDashOffset = $derived(RING_C * (1 - progressRatio));

	$effect(() => {
		if (pausedBySafety) {
			stop();
			mode = 'prompt';
		}
	});

	$effect(() => {
		const key = `${auth.sessionMode}:${auth.user?.id ?? 'anon'}`;
		if (stepsStorageKey === key) return;
		stepsStorageKey = key;
		stop();
		mode = 'prompt';
		idx = 0;
		localRemoteStatuses = {};
		respondingKeys = {};
		completedKeys = readCompletedSteps(auth.user?.id ?? null);
	});

	function findNextUndoneIndex(fromIdx: number): number {
		const len = items.length;
		if (len <= 1) return 0;
		for (let offset = 1; offset <= len; offset += 1) {
			const candidate = (fromIdx + offset) % len;
			if (!isItemDone(items[candidate])) {
				return candidate;
			}
		}
		return (fromIdx + 1) % len;
	}

	$effect(() => {
		if (!isBanner || mode !== 'prompt' || allDone || items.length === 0) return;
		if (isCurrentDone) {
			idx = findNextUndoneIndex(safeIdx);
		}
	});

	$effect(() => {
		if (!stepsStorageKey) return;
		writeCompletedSteps(auth.user?.id ?? null, completedKeys);
	});

	// Panduan langsung yang disesuaikan dengan masing-masing jenis ritual (bukan semuanya napas 4-2-6).
	const liveCue = $derived.by(() => {
		if (current.themeId === 'napas') {
			const pos = elapsedSec % CYCLE_SEC;
			if (pos < INHALE_SEC) {
				return {
					label: 'Tarik napas pelan',
					sub: `${INHALE_SEC - pos} dtk · lewat hidung`,
					detail: '4 dtk tarik · 2 dtk tahan · 6 dtk hembuskan'
				};
			}
			if (pos < INHALE_SEC + HOLD_SEC) {
				return {
					label: 'Tahan lembut',
					sub: `${INHALE_SEC + HOLD_SEC - pos} dtk · bahu rileks`,
					detail: '4 dtk tarik · 2 dtk tahan · 6 dtk hembuskan'
				};
			}
			return {
				label: 'Hembuskan perlahan',
				sub: `${CYCLE_SEC - pos} dtk · lepaskan penat`,
				detail: '4 dtk tarik · 2 dtk tahan · 6 dtk hembuskan'
			};
		}

		if (current.themeId === 'mata') {
			return {
				label: 'Tatap titik jauh di luar layar',
				sub: 'Sekitar 6 meter · berkedip perlahan',
				detail: 'Aturan 20-20-20 untuk meredakan lelah visual'
			};
		}

		if (current.themeId === 'regangan') {
			if (elapsedSec < 15) {
				return {
					label: 'Putar bahu ke belakang',
					sub: '5 putaran pelan · jangan terburu-buru',
					detail: 'Tahap 1 dari 3 · lepas ketegangan pundak'
				};
			}
			if (elapsedSec < 30) {
				return {
					label: 'Miringkan kepala ke kanan',
					sub: 'Rasakan tarikan lembut sisi kiri leher',
					detail: 'Tahap 2 dari 3 · jaga napas tetap teratur'
				};
			}
			return {
				label: 'Miringkan kepala ke kiri',
				sub: 'Lemaskan rahang dan pundakmu',
				detail: 'Tahap 3 dari 3 · hampir selesai'
			};
		}

		return {
			label: current.isRemote ? current.title : 'Beri ruang untuk pikiranmu',
			sub: current.isRemote ? current.instruction : 'Pilih satu hal yang wajar ditunda ke besok',
			detail: 'Tidak semua daftar tugas harus selesai sekaligus'
		};
	});

	function formatTimer(sec: number): string {
		const m = Math.floor(sec / 60);
		const s = sec % 60;
		return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
	}

	function stop() {
		if (timer) {
			clearInterval(timer);
			timer = null;
		}
	}

	function markCompleted(key: string) {
		if (!completedKeys.includes(key)) {
			completedKeys = [...completedKeys, key];
		}
	}

	async function dispatchQuestAction(item: UnifiedItem, action: QuestAction): Promise<boolean> {
		if (!item.isRemote || !item.logId) return true;
		const currentStatus = localRemoteStatuses[item.logId] ?? item.remoteStatus ?? 'offered';
		if (
			(action === 'mulai' && currentStatus === 'started') ||
			(action === 'nanti' && currentStatus === 'later') ||
			(action === 'selesai' && currentStatus === 'done')
		) {
			return true;
		}
		if (respondingKeys[item.key]) return false;
		respondingKeys = { ...respondingKeys, [item.key]: true };
		const optimistic: Record<QuestAction, QuestStatus> = {
			mulai: 'started',
			selesai: 'done',
			nanti: 'later',
			lewati: 'skipped'
		};
		const previousStatus = currentStatus;
		localRemoteStatuses = {
			...localRemoteStatuses,
			[item.logId]: optimistic[action]
		};
		try {
			const result = onQuestRespond ? await onQuestRespond(item.logId, action) : true;
			if (result === false) {
				localRemoteStatuses = {
					...localRemoteStatuses,
					[item.logId]: previousStatus
				};
				return false;
			}
			return true;
		} catch {
			localRemoteStatuses = {
				...localRemoteStatuses,
				[item.logId]: previousStatus
			};
			return false;
		} finally {
			const nextKeys = { ...respondingKeys };
			delete nextKeys[item.key];
			respondingKeys = nextKeys;
		}
	}

	function beginBreak(allowRepeat: boolean) {
		const activeItem = current;
		if (respondingKeys[activeItem.key]) return;
		if (isItemDone(activeItem) && (!allowRepeat || activeItem.isRemote)) return;
		stop();
		leftSec = activeItem.durationSec;
		elapsedSec = 0;
		mode = 'active';

		if (activeItem.isRemote) {
			void dispatchQuestAction(activeItem, 'mulai');
		}

		timer = setInterval(() => {
			if (leftSec <= 1) {
				stop();
				leftSec = 0;
				elapsedSec = activeItem.durationSec;
				if (activeItem.isRemote) {
					void (async () => {
						const ok = await dispatchQuestAction(activeItem, 'selesai');
						if (ok) {
							mode = 'done';
							markCompleted(activeItem.key);
						} else {
							mode = 'prompt';
							toast.push('Gagal menandai langkah selesai. Coba lagi.', 'amber');
						}
					})();
				} else {
					mode = 'done';
					markCompleted(activeItem.key);
					toast.push(`Jeda "${activeItem.title}" selesai.`, 'teal');
				}
			} else {
				leftSec -= 1;
				elapsedSec += 1;
			}
		}, 1000);
	}

	function startBreak() {
		beginBreak(false);
	}

	function repeatBreak() {
		beginBreak(true);
	}

	function selectBreak(nextIdx: number, restartIfActive = false) {
		idx = items.length > 0 ? nextIdx % items.length : 0;
		if (mode === 'active' && restartIfActive) {
			startBreak();
		} else {
			stop();
			mode = 'prompt';
		}
	}

	function nextBreak() {
		selectBreak(findNextUndoneIndex(safeIdx), false);
	}

	function deferCurrentQuest() {
		const activeItem = current;
		if (respondingKeys[activeItem.key]) return;
		stop();
		mode = 'prompt';
		if (activeItem.isRemote && !isItemDone(activeItem)) {
			void dispatchQuestAction(activeItem, 'nanti');
		}
		if (items.length > 1) {
			selectBreak(findNextUndoneIndex(safeIdx), false);
		}
	}

	function cancelBreak() {
		stop();
		mode = 'prompt';
	}

	async function completeNow() {
		const activeItem = current;
		if (respondingKeys[activeItem.key]) return;
		if (activeItem.remoteStatus === 'done' || isItemDone(activeItem)) {
			stop();
			elapsedSec = activeItem.durationSec;
			leftSec = 0;
			mode = 'done';
			markCompleted(activeItem.key);
			return;
		}

		if (activeItem.isRemote) {
			const ok = await dispatchQuestAction(activeItem, 'selesai');
			if (!ok) return;
		} else {
			toast.push(`Jeda "${activeItem.title}" tercatat.`, 'teal');
		}

		stop();
		elapsedSec = activeItem.durationSec;
		leftSec = 0;
		mode = 'done';
		markCompleted(activeItem.key);
	}

	onDestroy(stop);
</script>

{#if pausedBySafety}
	<section
		aria-label="Langkah ringan dijeda sementara"
		class="ritual-shell relative overflow-hidden rounded-[22px] border border-amber/40 bg-surface p-5 shadow-soft sm:p-7 print:hidden {className}"
	>
		<div class="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
			<div class="flex items-start gap-3.5">
				<span
					class="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-amber/40 bg-amber-tint text-amber-ink"
				>
					<LifeBuoy class="size-5" aria-hidden="true" />
				</span>
				<div class="space-y-1">
					<p class="font-metric text-xs font-medium text-amber-ink">
						Langkah ringan dijeda sementara
					</p>
					<h3 class="font-display text-[20px] leading-[1.3] font-medium text-heading">
						Ruang bantuan sedang aktif — fokus menenangkan diri terlebih dahulu.
					</h3>
					<p class="max-w-[54ch] text-sm leading-relaxed text-ink-2">
						Recharge Quest dijeda sementara agar kamu tidak terbebani target harian. Kamu bisa
						membuka ruang bantuan kapan saja.
					</p>
				</div>
			</div>

			<div class="flex shrink-0 flex-wrap items-center gap-2">
				<Button href="/bantuan" variant="deep" shape="pill" icon={ArrowRight} class="px-5">
					Buka Ruang Bantuan
				</Button>
			</div>
		</div>
	</section>
{:else if isBanner}
	<section
		aria-label="Langkah ringan hari ini"
		class="quest-banner relative grid grid-cols-1 items-center gap-2 overflow-hidden rounded-[22px] border border-[#ccdedc]/90 p-[18px] shadow-soft sm:rounded-[26px] md:grid-cols-[100px_minmax(0,1fr)] md:gap-[22px] md:py-5 md:pr-6 md:pl-0 lg:grid-cols-[132px_minmax(0,1fr)_auto] print:hidden {className}"
	>
		<!-- Ilustrasi daun botani tenang di kiri (desktop & tablet) -->
		<div
			aria-hidden="true"
			class="quest-art relative hidden min-h-[128px] items-end justify-center self-stretch md:row-span-2 md:flex lg:row-span-1"
		>
			<svg viewBox="0 0 130 130" width="118" height="118" fill="none">
				<path d="M47 129C34 98 32 66 47 19c17 25 25 56 15 110" fill="#7bc6b8" opacity=".55" />
				<path d="M50 128C52 91 65 54 104 27c-1 37-15 73-54 101Z" fill="#2b9d91" opacity=".55" />
				<path d="M49 129C32 95 19 75 5 69c2 33 14 49 44 60Z" fill="#b8e0d7" />
				<path
					d="M45 127 77 62M47 126 25 87"
					stroke="#328f88"
					stroke-width="2"
					stroke-linecap="round"
					opacity=".65"
				/>
			</svg>
		</div>

		<!-- Konten utama langkah ringan -->
		<div class="min-w-0 py-0 md:py-1.5">
			<div
				class="mb-1.5 flex items-center gap-1.5 text-xs leading-4 font-semibold {meta.accentTextClass}"
			>
				<Leaf class="size-[15px] shrink-0" aria-hidden="true" />
				<span>Langkah ringan hari ini</span>
			</div>

			{#if remoteEmpty}
				<div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
					<h3 class="font-display text-[19px] leading-[26px] font-medium text-heading text-pretty">
						Belum ada langkah dari server hari ini.
					</h3>
				</div>
				<p class="mt-1.5 text-[15px] leading-[23px] text-ink-2">
					Isi check-in atau muat ulang. Kalau katalog langkah kosong, itu perlu dicek di backend.
				</p>
			{:else if allDone}
				<div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
					<h3 class="font-display text-[19px] leading-[26px] font-medium text-heading text-pretty">
						Semua langkah hari ini sudah <em class="font-normal text-teal italic">selesai.</em>
					</h3>
					<span
						class="font-metric ml-auto inline-flex items-center gap-1.5 rounded-full border border-teal/35 bg-teal-subtle px-2.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-teal"
					>
						<span class="size-1.5 rounded-full bg-teal" aria-hidden="true"></span>
						<span>{doneCount}/{items.length} selesai</span>
					</span>
				</div>
				<p class="mt-1.5 text-[15px] leading-[23px] text-ink-2">
					{doneCount}/{items.length} langkah tercatat. Tidak perlu diulang hari ini.
				</p>
			{:else if mode === 'active'}
				<div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
					<h3 class="font-display text-[19px] leading-[26px] font-medium text-heading text-pretty">
						{liveCue.label}
					</h3>
					<span
						class="font-metric ml-auto inline-flex items-center rounded-full border border-teal/35 bg-teal-subtle px-3 py-1 text-[13px] leading-[18px] font-medium whitespace-nowrap text-teal"
					>
						{formatTimer(leftSec)}
					</span>
				</div>
				<p class="mt-1.5 text-[15px] leading-[23px] text-ink-2">{liveCue.sub}</p>
			{:else if mode === 'done'}
				<div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
					<h3 class="font-display text-[19px] leading-[26px] font-medium text-heading text-pretty">
						Jeda selesai. Semoga kepalamu terasa <em class="font-normal text-teal italic">
							lebih lega.
						</em>
					</h3>
					<span
						class="font-metric ml-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-ink-2"
					>
						<span class="size-1.5 rounded-full {meta.dotClass}" aria-hidden="true"></span>
						<span>{current.durationLabel} · {current.category || meta.shortTitle}</span>
					</span>
				</div>
				<p class="mt-1.5 text-[15px] leading-[23px] text-ink-2">{current.why}</p>
			{:else}
				<div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
					<h3 class="font-display text-[19px] leading-[26px] font-medium text-heading text-pretty">
						{current.title}
					</h3>
					<span
						class="font-metric ml-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-ink-2"
					>
						<span class="size-1.5 rounded-full {meta.dotClass}" aria-hidden="true"></span>
						<span>{current.durationLabel} · {current.category || meta.shortTitle}</span>
					</span>
				</div>
				<p class="mt-1.5 text-[15px] leading-[23px] text-ink-2">{current.instruction}</p>
			{/if}
		</div>

		<!-- Tombol aksi kanan -->
		{#if !allDone}
			<div
				class="flex flex-wrap items-center gap-2.5 pt-2 md:col-start-2 lg:col-start-auto lg:pt-0 lg:pl-2"
			>
				{#if remoteEmpty}
					{#if onReload}
						<Button variant="outline" shape="pill" onclick={() => void onReload()} class="px-5">
							Muat ulang
						</Button>
					{/if}
				{:else if mode === 'active'}
					<Button
						variant="deep"
						shape="pill"
						icon={Check}
						onclick={completeNow}
						disabled={isResponding}
						class="px-5"
					>
						{isResponding ? 'Menyimpan…' : 'Selesai'}
					</Button>
					<Button variant="outline" shape="pill" onclick={cancelBreak} class="px-5">Batal</Button>
				{:else if mode === 'done'}
					<Button variant="deep" shape="pill" icon={ArrowRight} onclick={nextBreak} class="px-5">
						Lanjut
					</Button>
					{#if !current.isRemote}
						<Button
							variant="outline"
							shape="pill"
							icon={RotateCcw}
							onclick={repeatBreak}
							class="px-5"
						>
							Ulangi
						</Button>
					{/if}
				{:else if isCurrentDone}
					<Button variant="deep" shape="pill" icon={ArrowRight} onclick={nextBreak} class="px-5">
						Lanjut
					</Button>
					{#if !current.isRemote}
						<Button
							variant="outline"
							shape="pill"
							icon={RotateCcw}
							onclick={repeatBreak}
							class="px-5"
						>
							Ulangi
						</Button>
					{/if}
				{:else}
					<Button
						variant="deep"
						shape="pill"
						icon={Play}
						onclick={startBreak}
						disabled={isResponding}
						class="px-5"
					>
						Mulai
					</Button>
					<Button
						variant="outline"
						shape="pill"
						icon={Check}
						onclick={completeNow}
						disabled={isResponding}
						class="px-5"
					>
						{isResponding ? 'Menyimpan…' : 'Selesai'}
					</Button>
					<button
						type="button"
						onclick={deferCurrentQuest}
						disabled={isResponding}
						class="press cursor-pointer px-3 py-2.5 text-sm leading-5 font-semibold text-heading transition-colors hover:text-ocean disabled:cursor-not-allowed disabled:opacity-50"
					>
						Nanti
					</button>
				{/if}
			</div>
		{/if}
	</section>
{:else}
	<section
		aria-label="Langkah ringan hari ini"
		class="ritual-shell relative flex flex-col overflow-hidden rounded-[22px] border border-border bg-surface shadow-soft print:hidden {className}"
	>
		<!-- Panggung utama ritual (kiri di banner, atas di compact) -->
		<div class="relative flex flex-col justify-between gap-5 overflow-hidden p-5 sm:p-7">
			<!-- Motif riak air tipis khas Mindscape di sudut kanan atas -->
			<svg
				viewBox="0 0 260 200"
				aria-hidden="true"
				class="pointer-events-none absolute -top-6 -right-8 h-48 w-64 text-teal/15"
			>
				<circle cx="210" cy="40" r="46" fill="none" stroke="currentColor" stroke-width="1" />
				<circle
					cx="210"
					cy="40"
					r="82"
					fill="none"
					stroke="currentColor"
					stroke-width="1"
					opacity="0.7"
				/>
				<circle
					cx="210"
					cy="40"
					r="120"
					fill="none"
					stroke="currentColor"
					stroke-width="1"
					opacity="0.45"
				/>
			</svg>
			<div
				aria-hidden="true"
				class="pointer-events-none absolute -top-16 -right-12 size-44 rounded-full blur-3xl"
				style="background: radial-gradient(circle, var(--ambient-teal) 0%, transparent 72%);"
			></div>

			<!-- Baris metadata editorial (tanpa uppercase kaku) -->
			<div class="relative z-10 flex flex-wrap items-center justify-between gap-2">
				<div class="flex items-center gap-2.5">
					<span class="size-2 rounded-full {meta.dotClass}" aria-hidden="true"></span>
					<span class="text-[13px] font-medium text-ink-2">Langkah ringan hari ini</span>
					<span aria-hidden="true" class="text-border-strong">·</span>
					<span class="font-metric text-xs text-ink-3">
						{String(safeIdx + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
					</span>
				</div>

				<div class="flex items-center gap-2">
					{#if doneCount > 0}
						<span
							class="font-metric inline-flex items-center gap-1.5 rounded-full border border-teal/35 bg-teal-subtle px-2.5 py-1 text-[11px] leading-none text-teal"
						>
							<Check class="size-3" aria-hidden="true" />
							{doneCount}/{items.length} selesai
						</span>
					{:else}
						<span class="font-metric text-xs text-ink-3">{current.durationLabel}</span>
					{/if}
				</div>
			</div>

			<!-- Konten utama panggung -->
			{#if mode === 'active'}
				<div
					class="anim-fade-up relative z-10 flex flex-col gap-5 py-1 sm:flex-row sm:items-center sm:gap-6"
				>
					<!-- Cincin progres SVG + halo napas organik -->
					<div class="relative flex size-24 shrink-0 items-center justify-center">
						{#if current.themeId === 'napas'}
							<span class="breath-halo absolute inset-0 rounded-full bg-teal/20" aria-hidden="true"
							></span>
						{/if}
						<svg viewBox="0 0 96 96" class="size-24 -rotate-90" aria-hidden="true">
							<circle
								cx="48"
								cy="48"
								r={RING_R}
								fill="none"
								stroke="var(--border)"
								stroke-width="4"
							/>
							<circle
								cx="48"
								cy="48"
								r={RING_R}
								fill="none"
								stroke={meta.ringStroke}
								stroke-width="4.5"
								stroke-linecap="round"
								stroke-dasharray={RING_C}
								stroke-dashoffset={ringDashOffset}
								class="transition-[stroke-dashoffset] duration-700 ease-out"
							/>
						</svg>
						<span
							class="font-metric absolute text-[17px] font-semibold text-heading"
							aria-label="Sisa waktu {formatTimer(leftSec)}"
						>
							{formatTimer(leftSec)}
						</span>
					</div>

					<div class="min-w-0 flex-1 space-y-1.5">
						<p
							class="font-display text-[22px] leading-[28px] font-medium text-heading"
							aria-live="polite"
						>
							{liveCue.label}
						</p>
						<p class="text-sm text-ink-2">{liveCue.sub}</p>
						<p class="font-metric pt-0.5 text-[11px] text-ink-3">{liveCue.detail}</p>
					</div>
				</div>

				<div class="relative z-10 flex flex-wrap items-center gap-2 pt-1">
					<Button
						variant="deep"
						shape="pill"
						icon={Check}
						onclick={completeNow}
						disabled={isResponding}
						class="px-5"
					>
						{isResponding ? 'Menyimpan…' : 'Selesai'}
					</Button>
					<button
						type="button"
						onclick={() => ambient.toggle('ocean')}
						aria-pressed={ambient.playing}
						class="press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors duration-[var(--dur-state)] {ambient.playing
							? 'border-teal/50 bg-teal-subtle text-teal'
							: 'border-border bg-canvas text-ink-2 hover:border-border-strong hover:text-heading'}"
					>
						{#if ambient.playing}
							<Volume2 class="size-3.5" aria-hidden="true" />
							<span>Ombak aktif</span>
						{:else}
							<VolumeX class="size-3.5" aria-hidden="true" />
							<span>Suara ombak</span>
						{/if}
					</button>
					<button
						type="button"
						onclick={cancelBreak}
						class="press inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-xs font-medium text-ink-3 transition-colors hover:bg-canvas hover:text-heading"
					>
						<X class="size-3.5" aria-hidden="true" />
						<span>Batal</span>
					</button>
				</div>
			{:else if mode === 'done'}
				<div class="anim-fade-up relative z-10 space-y-2 py-1">
					<p
						class="font-display text-[24px] leading-[30px] font-medium text-heading text-balance sm:text-[26px]"
					>
						Semoga kepalamu terasa sedikit <em class="font-normal text-teal italic">lebih lega.</em>
					</p>
					<p class="max-w-[46ch] text-sm leading-relaxed text-ink-2">{current.why}</p>
				</div>

				<div class="relative z-10 flex flex-wrap items-center gap-2.5 pt-1">
					<Button variant="deep" shape="pill" icon={ArrowRight} onclick={nextBreak} class="px-5">
						Lanjut langkah berikutnya
					</Button>
					{#if !current.isRemote}
						<Button variant="outline" shape="pill" icon={RotateCcw} onclick={repeatBreak}>
							Ulangi
						</Button>
					{/if}
				</div>
			{:else}
				<div class="relative z-10 space-y-2.5">
					<h3
						class="font-display text-[24px] leading-[1.18] font-medium tracking-[-0.015em] text-heading sm:text-[28px]"
					>
						{#if current.headlineAccent}
							{current.headlineLead}
							<em class="font-normal italic {meta.accentTextClass}">{current.headlineAccent}</em>
						{:else}
							{current.title}
						{/if}
					</h3>
					<p class="max-w-[48ch] text-[15px] leading-[24px] text-pretty text-ink-2">
						{current.instruction}
					</p>
					<p class="text-xs leading-relaxed text-ink-3">{current.why}</p>
				</div>

				<div class="relative z-10 flex flex-wrap items-center gap-2.5 pt-1">
					{#if isCurrentDone && !allDone}
						<Button variant="deep" shape="pill" icon={ArrowRight} onclick={nextBreak} class="px-5">
							Lanjut langkah berikutnya
						</Button>
						{#if !current.isRemote}
							<Button variant="outline" shape="pill" icon={RotateCcw} onclick={repeatBreak}>
								Ulangi
							</Button>
						{/if}
					{:else if isCurrentDone}
						{#if !current.isRemote}
							<Button variant="outline" shape="pill" icon={RotateCcw} onclick={repeatBreak}>
								Ulangi
							</Button>
						{/if}
					{:else}
						<Button
							variant="deep"
							shape="pill"
							icon={Play}
							onclick={startBreak}
							disabled={isResponding}
							class="px-5"
						>
							<span>Mulai</span>
							<span class="font-metric opacity-80">· {current.durationLabel}</span>
						</Button>
					{/if}

					<button
						type="button"
						onclick={() => ambient.toggle('ocean')}
						aria-pressed={ambient.playing}
						class="press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors duration-[var(--dur-state)] {ambient.playing
							? 'border-teal/50 bg-teal-subtle text-teal'
							: 'border-border bg-canvas text-ink-2 hover:border-border-strong hover:text-heading'}"
					>
						{#if ambient.playing}
							<Volume2 class="size-3.5" aria-hidden="true" />
							<span>Ombak aktif</span>
						{:else}
							<VolumeX class="size-3.5" aria-hidden="true" />
							<span>Suara ombak</span>
						{/if}
					</button>

					{#if current.themeId === 'napas'}
						<button
							type="button"
							onclick={() => calmModal.show(1)}
							class="press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-ink-2 transition-colors hover:bg-canvas hover:text-heading"
						>
							<Maximize2 class="size-3.5" aria-hidden="true" />
							<span>Layar penuh</span>
						</button>
					{/if}

					{#if current.isRemote && !isCurrentDone}
						<button
							type="button"
							onclick={deferCurrentQuest}
							disabled={isResponding}
							class="press inline-flex min-h-11 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-ink-3 transition-colors hover:bg-canvas hover:text-heading disabled:cursor-not-allowed disabled:opacity-50"
						>
							<Clock class="size-3.5" aria-hidden="true" />
							<span>Nanti</span>
						</button>
					{/if}

					{#if isCurrentDone}
						<span class="font-metric ml-auto inline-flex items-center gap-1 text-xs text-teal">
							<Check class="size-3.5" aria-hidden="true" />
							Sudah selesai
						</span>
					{/if}
				</div>
			{/if}
		</div>

		<!-- Indeks Ritual / Quest (panel kanan di banner, baris selector ringkas di compact) -->
		{#if isBanner}
			<div
				role="tablist"
				aria-label="Pilih ritual latihan ringan"
				class="flex flex-col justify-center gap-1.5 border-t border-border bg-canvas/60 p-3 sm:p-4 lg:border-t-0 lg:border-l"
			>
				<div class="grid grid-cols-2 gap-1.5 lg:grid-cols-1 lg:gap-1">
					{#each items as item, i (item.key)}
						{@const itemMeta = RITUAL_META[item.themeId]}
						{@const Icon = itemMeta.icon}
						{@const active = i === safeIdx}
						{@const done = isItemDone(item)}
						<button
							type="button"
							role="tab"
							aria-selected={active}
							onclick={() => selectBreak(i, mode === 'active')}
							class="group press flex min-h-11 items-center gap-3 rounded-[14px] border px-3 py-2.5 text-left transition-all duration-150 {active
								? 'border-border-strong bg-surface shadow-soft'
								: 'border-transparent bg-transparent hover:border-border/80 hover:bg-surface/65'}"
						>
							<span
								class="inline-flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors {active
									? itemMeta.iconActiveClass
									: 'border-border bg-surface text-ink-3 group-hover:text-heading'}"
							>
								{#if done}
									<Check class="size-3.5 text-teal" aria-hidden="true" />
								{:else}
									<Icon class="size-3.5" aria-hidden="true" />
								{/if}
							</span>

							<div class="min-w-0 flex-1">
								<div class="flex items-baseline justify-between gap-2">
									<span
										class="truncate text-[13px] font-semibold {active
											? 'text-heading'
											: 'text-ink-2 group-hover:text-heading'}"
									>
										{item.shortTitle}
									</span>
									<span
										class="font-metric shrink-0 text-[11px] {active
											? itemMeta.accentTextClass
											: 'text-ink-3'}"
									>
										{item.durationShort}
									</span>
								</div>
								<p class="hidden truncate text-[11px] text-ink-3 lg:block">{item.subtitle}</p>
							</div>
						</button>
					{/each}
				</div>
			</div>
		{:else}
			<!-- Mode compact (Focus Room): selector ramping di bagian bawah -->
			<div
				role="tablist"
				aria-label="Pilih ritual latihan ringan"
				class="grid grid-cols-2 gap-1.5 border-t border-border bg-canvas/60 p-2.5 sm:grid-cols-4"
			>
				{#each items as item, i (item.key)}
					{@const itemMeta = RITUAL_META[item.themeId]}
					{@const Icon = itemMeta.icon}
					{@const active = i === safeIdx}
					{@const done = isItemDone(item)}
					<button
						type="button"
						role="tab"
						aria-selected={active}
						onclick={() => selectBreak(i, mode === 'active')}
						class="press inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 {active
							? 'border-border-strong bg-surface text-heading shadow-soft'
							: 'border-transparent text-ink-2 hover:bg-surface/65 hover:text-heading'}"
					>
						{#if done}
							<Check class="size-3.5 shrink-0 text-teal" aria-hidden="true" />
						{:else}
							<Icon
								class="size-3.5 shrink-0 {active ? 'text-teal' : 'text-ink-3'}"
								aria-hidden="true"
							/>
						{/if}
						<span class="truncate">{item.shortTitle.split(' ')[0]}</span>
					</button>
				{/each}
			</div>
		{/if}
	</section>
{/if}

<style>
	/* Siklus napas 12 detik: 0-33.3% tarik (4s), 33.3-50% tahan (2s), 50-100% hembuskan (6s). */
	@keyframes breath-halo {
		0%,
		100% {
			transform: scale(0.84);
			opacity: 0.16;
		}
		33.33% {
			transform: scale(1.12);
			opacity: 0.42;
		}
		50% {
			transform: scale(1.12);
			opacity: 0.34;
		}
	}

	.quest-banner {
		background: linear-gradient(105deg, rgba(255, 255, 255, 0.95), rgba(239, 248, 246, 0.86));
	}
	.quest-art {
		background: radial-gradient(ellipse at 42% 74%, #d2ece6, transparent 68%);
	}
	:global([data-theme='dark']) .quest-banner {
		border-color: var(--border);
		background: linear-gradient(105deg, rgba(17, 27, 46, 0.96), rgba(15, 42, 46, 0.88));
	}
	:global([data-theme='dark']) .quest-art {
		background: radial-gradient(ellipse at 42% 74%, rgba(45, 212, 191, 0.16), transparent 68%);
	}
	@media (prefers-color-scheme: dark) {
		:global([data-theme='system']) .quest-banner {
			border-color: var(--border);
			background: linear-gradient(105deg, rgba(17, 27, 46, 0.96), rgba(15, 42, 46, 0.88));
		}
		:global([data-theme='system']) .quest-art {
			background: radial-gradient(ellipse at 42% 74%, rgba(45, 212, 191, 0.16), transparent 68%);
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.breath-halo {
			animation: breath-halo 12s ease-in-out infinite;
		}
	}
</style>
