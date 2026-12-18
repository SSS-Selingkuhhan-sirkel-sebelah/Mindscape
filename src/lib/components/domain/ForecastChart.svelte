<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import { offsetLabel } from '#lib/utils/forecast/chartSeries.js';
	import type { ChartSeries } from '#lib/utils/forecast/chartSeries.js';
	import {
		RISK_HIGH,
		RISK_LOW,
		zoneLabel,
		zoneTone,
		type RiskTone
	} from '#lib/utils/forecast/risk.js';

	type Props = {
		series: ChartSeries;
		/** Tampilkan label "Ilustrasi" bila data berasal dari contoh, bukan server. */
		isIllustration?: boolean;
		class?: string;
	};

	let { series, isIllustration = false, class: className = '' }: Props = $props();

	const uid = $props.id();

	const CONTEXT_NAME = 'Skor stres harian (konteks)';
	const PROJECTION_NAME = 'Proyeksi beban burnout';
	const DAY_MS = 86_400_000;

	/** Titik gabungan: Seri_Konteks lalu Seri_Proyeksi. Kedua seri tidak berbagi path. */
	type Item = {
		kind: 'context' | 'projection';
		date: string;
		label: string;
		value: number;
		lower?: number;
		upper?: number;
		zone?: 'rendah' | 'sedang' | 'tinggi';
	};

	const items = $derived<Item[]>([
		...series.context.map((p): Item => ({ kind: 'context', ...p })),
		...series.projection.map((p): Item => ({ kind: 'projection', ...p }))
	]);

	const hasProjection = $derived(series.projection.length > 0);
	const hasContext = $derived(series.context.length > 0);

	const peakIdx = $derived.by(() => {
		let best = -1;
		items.forEach((p, i) => {
			if (p.kind === 'projection' && (best < 0 || p.value > items[best].value)) best = i;
		});
		return best;
	});
	const defaultIdx = $derived(peakIdx >= 0 ? peakIdx : Math.max(0, items.length - 1));

	let activeIndex = $state<number | null>(null);
	const currentIdx = $derived(
		activeIndex !== null && activeIndex < items.length ? activeIndex : defaultIdx
	);
	const selected = $derived<Item | undefined>(items[currentIdx]);

	const W = 900;
	const H = 280;
	const PAD = { top: 38, right: 24, bottom: 42, left: 54 };
	const innerW = W - PAD.left - PAD.right;
	const innerH = H - PAD.top - PAD.bottom;

	const yPos = (v: number) => PAD.top + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;

	function dayNum(iso: string): number | null {
		const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
		if (!m) return null;
		const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
		return Number.isFinite(ms) ? Math.round(ms / DAY_MS) : null;
	}

	// Posisi x mengikuti hari kalender; bila ada tanggal tak valid, jatuh ke jarak merata per indeks.
	const layout = $derived.by(() => {
		const nums = items.map((p) => dayNum(p.date));
		const valid = items.length > 0 && nums.every((n): n is number => n !== null);
		if (!valid) return { valid: false as const, min: 0, max: 0, anchor: null as number | null };
		const days = nums;
		const first = Math.min(...days);
		const last = Math.max(...days);
		const a = series.anchorDate ? dayNum(series.anchorDate) : null;
		const anchor = a !== null && a >= first - 1 && a <= last ? a : null;
		return {
			valid: true as const,
			min: anchor !== null ? Math.min(first, anchor) : first,
			max: last,
			anchor
		};
	});

	const xs = $derived(
		items.map((p, i) => {
			if (items.length <= 1) return PAD.left + innerW / 2;
			if (layout.valid && layout.max > layout.min) {
				const d = dayNum(p.date) as number;
				return PAD.left + ((d - layout.min) / (layout.max - layout.min)) * innerW;
			}
			return PAD.left + (i / (items.length - 1)) * innerW;
		})
	);

	const dividerX = $derived(
		layout.valid && layout.anchor !== null
			? layout.max > layout.min
				? PAD.left + ((layout.anchor - layout.min) / (layout.max - layout.min)) * innerW
				: PAD.left + innerW / 2
			: null
	);

	function smoothSpline(coords: Array<{ x: number; y: number }>): string {
		if (coords.length === 0) return '';
		if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
		let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
		for (let i = 0; i < coords.length - 1; i++) {
			const p0 = coords[Math.max(0, i - 1)];
			const p1 = coords[i];
			const p2 = coords[i + 1];
			const p3 = coords[Math.min(coords.length - 1, i + 2)];
			const cp1x = p1.x + (p2.x - p0.x) / 6;
			const cp1y = p1.y + (p2.y - p0.y) / 6;
			const cp2x = p2.x - (p3.x - p1.x) / 6;
			const cp2y = p2.y - (p3.y - p1.y) / 6;
			d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
		}
		return d;
	}

	const contextCoords = $derived(
		items.flatMap((p, i) => (p.kind === 'context' ? [{ x: xs[i], y: yPos(p.value) }] : []))
	);
	const projectionIdxs = $derived(items.flatMap((p, i) => (p.kind === 'projection' ? [i] : [])));
	const projectionCoords = $derived(
		projectionIdxs.map((i) => ({ x: xs[i], y: yPos(items[i].value) }))
	);

	const contextPath = $derived(contextCoords.length >= 2 ? smoothSpline(contextCoords) : '');
	const projectionPath = $derived(
		projectionCoords.length >= 2 ? smoothSpline(projectionCoords) : ''
	);

	const bandPath = $derived.by(() => {
		if (projectionIdxs.length < 2) return '';
		const upper = projectionIdxs.map((i) => ({
			x: xs[i],
			y: yPos(items[i].upper ?? items[i].value)
		}));
		const lower = [...projectionIdxs]
			.reverse()
			.map((i) => ({ x: xs[i], y: yPos(items[i].lower ?? items[i].value) }));
		return `${smoothSpline(upper)} ${smoothSpline(lower).replace(/^M /, 'L ')} Z`;
	});

	function seriesName(p: Item): string {
		return p.kind === 'projection' ? PROJECTION_NAME : CONTEXT_NAME;
	}
	function valueText(p: Item): string {
		return p.kind === 'projection' ? `${p.value}%` : `${p.value}/100`;
	}

	const selectedX = $derived(selected ? xs[currentIdx] : PAD.left);
	const selectedY = $derived(selected ? yPos(selected.value) : PAD.top);
	const selectedOffset = $derived(selected ? offsetLabel(selected.date, series.anchorDate) : '');

	const tooltipText = $derived(
		selected
			? `${selected.label} ${selectedOffset} · ${seriesName(selected)} ${valueText(selected)}`
			: ''
	);
	const tooltipWidth = 360;
	const tooltipX = $derived(
		Math.max(PAD.left, Math.min(W - PAD.right - tooltipWidth, selectedX - tooltipWidth / 2))
	);
	const tooltipY = $derived(selectedY > 74 ? selectedY - 46 : selectedY + 16);

	const summaryText = $derived.by(() => {
		const proj = series.projection;
		if (proj.length === 0) return 'Grafik proyeksi 7 hari belum tersedia.';
		const peak = proj.reduce((a, b) => (b.value > a.value ? b : a));
		const ctx = hasContext
			? `Garis tipis menunjukkan skor stres harian ${series.context.length} hari terakhir sebagai konteks. `
			: 'Skor stres harian belum tersedia. ';
		return `${ctx}Garis putus-putus menunjukkan proyeksi beban burnout ${proj.length} hari ke depan dengan pita kepercayaan, puncak ${peak.value}% pada ${peak.label}, zona ${zoneLabel(peak.zone).toLowerCase()}.`;
	});

	const zoneBands: Array<{ from: number; to: number; tone: RiskTone; name: string }> = [
		{ from: 0, to: RISK_LOW, tone: 'teal', name: 'Rendah' },
		{ from: RISK_LOW, to: RISK_HIGH, tone: 'ocean', name: 'Sedang' },
		{ from: RISK_HIGH, to: 100, tone: 'amber', name: 'Tinggi' }
	];
	const toneVar: Record<RiskTone, string> = {
		teal: 'var(--teal)',
		ocean: 'var(--ocean)',
		amber: 'var(--amber)'
	};
	const toneText: Record<RiskTone, string> = {
		teal: 'text-teal',
		ocean: 'text-ocean-action',
		amber: 'text-amber-ink'
	};

	function moveTo(idx: number) {
		activeIndex = idx;
		document.getElementById(`${uid}-pt-${idx}`)?.focus();
	}

	function handleKeydown(e: KeyboardEvent, idx: number) {
		if (e.key === 'ArrowRight') {
			e.preventDefault();
			moveTo(Math.min(items.length - 1, idx + 1));
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			moveTo(Math.max(0, idx - 1));
		} else if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			activeIndex = idx;
		}
	}
</script>

<Card padding="lg" class="flex flex-col gap-4 rounded-2xl {className}">
	<div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
		<div class="space-y-1">
			<div class="flex flex-wrap items-center gap-2">
				<h2 class="font-display text-headline-md font-medium text-heading">
					Ritme 7 hari lalu &amp; proyeksi 7 hari
				</h2>
				{#if isIllustration}
					<Pill tone="amber">Ilustrasi</Pill>
				{/if}
			</div>
			<p class="text-xs text-ink-2">
				Dua metrik berbeda: skor stres harian (0–100) sebagai konteks, dan proyeksi beban burnout
				(%) dengan rentang kepercayaan.
			</p>
			{#if isIllustration}
				<p class="text-xs text-ink-2">Data contoh, bukan datamu.</p>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-ink-2">
			<span class="inline-flex items-center gap-1.5">
				<span class="h-0.5 w-3.5 rounded-full bg-ocean"></span>
				{CONTEXT_NAME}
			</span>
			<span class="inline-flex items-center gap-1.5">
				<span class="w-3.5 border-t-2 border-dashed border-amber"></span>
				{PROJECTION_NAME}
			</span>
		</div>
	</div>

	{#if !hasProjection}
		<div
			class="rounded-xl border border-dashed border-border-strong bg-subtle/60 px-4 py-8 text-center"
		>
			<p class="text-sm font-medium text-heading">Proyeksi 7 hari belum terbentuk</p>
			<p class="mt-1 text-xs text-ink-2">
				Proyeksi muncul setelah data check-in dan ritme cukup. Grafik akan terisi otomatis begitu
				proyeksi tersedia.
			</p>
		</div>
	{:else}
		{#if !hasContext}
			<p class="text-xs text-ink-2">
				Skor stres harian belum tersedia, jadi grafik menampilkan proyeksi saja.
			</p>
		{/if}

		<!-- Chart Stage: disembunyikan di bawah sm, digantikan ForecastDayStrip -->
		<div class="hidden w-full rounded-xl border border-border bg-canvas p-3 sm:block sm:p-4">
			<svg viewBox="0 0 {W} {H}" class="h-auto w-full" role="img" aria-label={summaryText}>
				<defs>
					<linearGradient id="{uid}-band-fill" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0%" stop-color="var(--amber)" stop-opacity="0.14" />
						<stop offset="55%" stop-color="var(--amber)" stop-opacity="0.26" />
						<stop offset="100%" stop-color="var(--amber)" stop-opacity="0.16" />
					</linearGradient>
					{#if projectionPath}
						<mask id="{uid}-projection-mask">
							<path
								d={projectionPath}
								fill="none"
								stroke="white"
								stroke-width="8"
								stroke-linecap="round"
								class="anim-draw"
								style="--len: 700; animation-delay: 240ms;"
							/>
						</mask>
					{/if}
				</defs>

				<!-- Latar Zona_Risiko (batas 33 dan 66) -->
				{#each zoneBands as band (band.name)}
					<rect
						x={PAD.left}
						y={yPos(band.to)}
						width={innerW}
						height={yPos(band.from) - yPos(band.to)}
						fill={toneVar[band.tone]}
						opacity="0.08"
					/>
					<text
						x={W - PAD.right - 8}
						y={yPos(band.to) + 15}
						text-anchor="end"
						fill="var(--ink-3)"
						font-size="11"
						font-weight="600"
						class="font-metric"
					>
						{band.name}
					</text>
				{/each}

				<text
					x={PAD.left}
					y="18"
					text-anchor="start"
					fill="var(--ink-2)"
					font-size="12"
					font-weight="600"
				>
					Skor stres (0–100) · Beban burnout (%)
				</text>

				<!-- Gridline pada 0, batas zona, dan 100 -->
				{#each [100, RISK_HIGH, RISK_LOW, 0] as tick (tick)}
					<line
						x1={PAD.left}
						y1={yPos(tick)}
						x2={W - PAD.right}
						y2={yPos(tick)}
						stroke={tick === 0 ? 'var(--border-strong)' : 'var(--border)'}
						stroke-width="1"
					/>
					<text
						x={PAD.left - 10}
						y={yPos(tick) + 4}
						text-anchor="end"
						fill="var(--ink-3)"
						font-size="12"
						class="font-metric"
					>
						{tick}
					</text>
				{/each}

				<!-- Pita kepercayaan proyeksi -->
				{#if bandPath}
					<path d={bandPath} fill="url(#{uid}-band-fill)" />
				{/if}

				<!-- Pemisah Hari Ini -->
				{#if dividerX !== null}
					<line
						x1={dividerX}
						y1="28"
						x2={dividerX}
						y2={PAD.top + innerH}
						stroke="var(--border-strong)"
						stroke-width="1"
					/>
					<rect
						x={dividerX - 36}
						y="6"
						width="72"
						height="22"
						rx="11"
						fill="var(--surface)"
						stroke="var(--border-strong)"
						stroke-width="1"
					/>
					<text
						x={dividerX}
						y="21"
						text-anchor="middle"
						fill="var(--heading)"
						font-size="11.5"
						font-weight="600"
						class="font-metric"
					>
						Hari Ini
					</text>
				{/if}

				<!-- Seri_Konteks: garis tipis ocean -->
				{#if contextPath}
					<path
						d={contextPath}
						fill="none"
						stroke="var(--ocean)"
						stroke-width="1.6"
						stroke-linecap="round"
						stroke-linejoin="round"
						class="anim-draw"
						style="--len: 700;"
					/>
				{/if}

				<!-- Seri_Proyeksi: amber putus-putus, tidak tersambung ke konteks -->
				{#if projectionPath}
					<path
						d={projectionPath}
						fill="none"
						stroke="var(--amber)"
						stroke-width="2.6"
						stroke-dasharray="6 5"
						stroke-linecap="round"
						stroke-linejoin="round"
						mask="url(#{uid}-projection-mask)"
					/>
				{/if}

				{#if selected}
					<line
						x1={selectedX}
						y1={selectedY}
						x2={selectedX}
						y2={PAD.top + innerH}
						stroke={selected.kind === 'projection' ? 'var(--amber)' : 'var(--ocean)'}
						stroke-width="1"
						stroke-dasharray="2 3"
						opacity="0.55"
					/>
				{/if}

				<!-- Titik data dan target interaktif -->
				{#each items as p, i (`${p.kind}-${p.date}`)}
					{@const cx = xs[i]}
					{@const cy = yPos(p.value)}
					{@const isActive = i === currentIdx}
					<g>
						{#if p.kind === 'context'}
							<circle
								{cx}
								{cy}
								r={isActive ? 5 : 2.8}
								fill="var(--surface)"
								stroke="var(--ocean)"
								stroke-width={isActive ? 2.2 : 1.6}
							/>
						{:else}
							<circle
								{cx}
								{cy}
								r={isActive ? 5.5 : 3.4}
								fill={isActive ? 'var(--amber-tint)' : 'var(--surface)'}
								stroke="var(--amber)"
								stroke-width={isActive ? 2.6 : 2}
							/>
						{/if}

						<circle
							id="{uid}-pt-{i}"
							{cx}
							{cy}
							r="16"
							fill="transparent"
							role="button"
							tabindex="0"
							aria-label="{p.label} {offsetLabel(p.date, series.anchorDate)}, {seriesName(
								p
							)}: {valueText(p)}{p.kind === 'projection'
								? `, rentang ${p.lower} hingga ${p.upper} persen, zona ${p.zone ? zoneLabel(p.zone).toLowerCase() : ''}`
								: ''}"
							onmouseenter={() => (activeIndex = i)}
							onfocus={() => (activeIndex = i)}
							onclick={() => (activeIndex = i)}
							onkeydown={(e) => handleKeydown(e, i)}
							class="cursor-pointer"
						/>

						{#if i === 0 || i === items.length - 1 || i === currentIdx || (i % 2 === 0 && Math.abs(i - currentIdx) > 1 && i < items.length - 2)}
							<text
								x={cx}
								y={H - 12}
								text-anchor={i === 0 ? 'start' : i === items.length - 1 ? 'end' : 'middle'}
								fill={isActive
									? p.kind === 'projection'
										? 'var(--amber-ink)'
										: 'var(--heading)'
									: 'var(--ink-3)'}
								font-size="11.5"
								font-weight={isActive ? '600' : '500'}
								class="font-metric"
							>
								{p.label}
							</text>
						{/if}
					</g>
				{/each}

				<!-- Tooltip -->
				{#if selected}
					<g
						transform="translate({tooltipX.toFixed(1)}, {tooltipY.toFixed(1)})"
						class="pointer-events-none"
					>
						<rect
							x="0"
							y="0"
							width={tooltipWidth}
							height="30"
							rx="15"
							fill="var(--deep)"
							stroke="var(--deep-border)"
							stroke-width="1"
						/>
						<text
							x={tooltipWidth / 2}
							y="19"
							text-anchor="middle"
							fill="var(--on-deep)"
							font-size="11.5"
							font-weight="500"
							class="font-metric"
						>
							{tooltipText}
						</text>
					</g>
				{/if}
			</svg>
		</div>

		<!-- Strip detail: tanggal, offset, seri, nilai, serta rentang dan zona untuk proyeksi -->
		{#if selected}
			<div
				class="hidden flex-wrap items-center justify-between gap-x-5 gap-y-1.5 rounded-xl border border-border bg-subtle/60 px-4 py-2.5 text-xs text-ink-2 sm:flex"
				aria-live="polite"
			>
				<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
					<span class="font-semibold text-heading">
						{selected.label}
						{selectedOffset} · {seriesName(selected)}
					</span>
					<span>
						{selected.kind === 'projection' ? 'Beban burnout:' : 'Skor stres:'}
						<strong class="font-metric text-heading">{valueText(selected)}</strong>
					</span>
					{#if selected.kind === 'projection' && selected.lower !== undefined && selected.upper !== undefined}
						<span>
							Rentang kepercayaan: <strong class="font-metric text-heading">
								{selected.lower}–{selected.upper}%
							</strong>
						</span>
					{/if}
				</div>
				{#if selected.kind === 'projection' && selected.zone}
					<span class="font-semibold {toneText[zoneTone(selected.zone)]}">
						Zona {zoneLabel(selected.zone).toLowerCase()}
					</span>
				{/if}
			</div>
		{/if}
	{/if}

	<table class="sr-only">
		<caption>Skor stres harian dan proyeksi beban burnout</caption>
		<thead>
			<tr>
				<th>Tanggal</th>
				<th>Seri</th>
				<th>Nilai</th>
				<th>Rentang</th>
			</tr>
		</thead>
		<tbody>
			{#each items as p (`${p.kind}-${p.date}`)}
				<tr>
					<td>{p.label} {offsetLabel(p.date, series.anchorDate)}</td>
					<td>{seriesName(p)}</td>
					<td>{valueText(p)}</td>
					<td>
						{p.kind === 'projection' ? `${p.lower}–${p.upper}%, zona ${p.zone ?? ''}` : '–'}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</Card>
