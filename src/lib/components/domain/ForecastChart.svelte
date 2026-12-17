<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import type { ForecastPoint } from '#lib/mock/should.js';

	type Props = {
		points: ForecastPoint[];
		threshold: number;
		/** Tanggal patokan "Hari Ini" (YYYY-MM-DD) agar label H-n / Hari Ini / H+n akurat secara kalender. */
		anchorDate?: string;
		/** Catatan opsional saat grafik menampilkan ilustrasi contoh (akun baru < 7 hari). */
		previewNotice?: string | null;
		class?: string;
	};

	let {
		points,
		threshold,
		anchorDate,
		previewNotice = null,
		class: className = ''
	}: Props = $props();

	const uid = $props.id();

	const splitIdx = $derived(points.findIndex((p) => p.kind === 'forecast'));
	const defaultIdx = $derived(
		splitIdx >= 0 ? Math.min(points.length - 1, splitIdx + 2) : Math.max(0, points.length - 1)
	);

	let activeIndex = $state<number | null>(null);
	const currentIdx = $derived(activeIndex ?? defaultIdx);

	const W = 900;
	const H = 276;
	const PAD = { top: 38, right: 24, bottom: 42, left: 54 };
	const innerW = W - PAD.left - PAD.right;
	const innerH = H - PAD.top - PAD.bottom;

	const xPos = (i: number) =>
		points.length <= 1 ? PAD.left + innerW / 2 : PAD.left + (i / (points.length - 1)) * innerW;
	const yPos = (v: number) => PAD.top + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;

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

	const actualCoords = $derived(
		points
			.map((p, i) => ({ p, i }))
			.filter(({ p }) => p.kind === 'actual')
			.map(({ p, i }) => ({ x: xPos(i), y: yPos(p.value) }))
	);

	const forecastSlice = $derived(splitIdx > 0 ? points.slice(splitIdx - 1) : []);

	const forecastCoords = $derived(
		forecastSlice.map((p, k) => ({ x: xPos(splitIdx - 1 + k), y: yPos(p.value) }))
	);

	const actualPath = $derived(smoothSpline(actualCoords));

	const actualAreaPath = $derived.by(() => {
		if (actualCoords.length < 2) return '';
		const first = actualCoords[0];
		const last = actualCoords[actualCoords.length - 1];
		const bottom = PAD.top + innerH;
		return `${actualPath} L ${last.x.toFixed(1)} ${bottom.toFixed(1)} L ${first.x.toFixed(1)} ${bottom.toFixed(1)} Z`;
	});

	const forecastPath = $derived(smoothSpline(forecastCoords));

	const bandPath = $derived.by(() => {
		if (forecastSlice.length < 2) return '';
		const upperCoords = forecastSlice.map((p, k) => ({
			x: xPos(splitIdx - 1 + k),
			y: yPos(p.upper ?? p.value)
		}));
		const lowerCoords = [...forecastSlice].reverse().map((p, k) => {
			const idx = splitIdx - 1 + (forecastSlice.length - 1 - k);
			return { x: xPos(idx), y: yPos(p.lower ?? p.value) };
		});
		const upperD = smoothSpline(upperCoords);
		const lowerD = smoothSpline(lowerCoords).replace(/^M /, 'L ');
		return `${upperD} ${lowerD} Z`;
	});

	const thresholdY = $derived(yPos(threshold));
	const todayIdx = $derived(splitIdx > 0 ? splitIdx - 1 : -1);
	const effectiveAnchorDate = $derived(
		anchorDate ?? (todayIdx >= 0 ? points[todayIdx]?.date : undefined)
	);
	const dividerLabel = $derived(
		todayIdx >= 0 && effectiveAnchorDate && points[todayIdx]?.date === effectiveAnchorDate
			? 'Hari Ini'
			: 'Terakhir'
	);
	const selected = $derived(points[currentIdx]);

	const selectedX = $derived(xPos(currentIdx));
	const selectedY = $derived(selected ? yPos(selected.value) : PAD.top);

	function isoDayDiff(targetIso: string, baseIso: string): number | null {
		const parse = (iso: string) => {
			const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
			if (!m) return null;
			return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
		};
		const t = parse(targetIso);
		const b = parse(baseIso);
		if (t === null || b === null) return null;
		return Math.round((t - b) / 86_400_000);
	}

	const offsetLabel = $derived.by(() => {
		if (!selected) return '';
		if (effectiveAnchorDate) {
			const calDiff = isoDayDiff(selected.date, effectiveAnchorDate);
			if (calDiff !== null) {
				if (calDiff === 0) return '(Hari Ini)';
				if (calDiff > 0) return `(H+${calDiff})`;
				return `(H${calDiff})`;
			}
		}
		if (splitIdx <= 0) return '';
		const diff = currentIdx - (splitIdx - 1);
		if (diff === 0) return '(Hari Ini)';
		if (diff > 0) return `(H+${diff})`;
		return `(H${diff})`;
	});

	const tooltipText = $derived(
		selected
			? `${selected.label} ${offsetLabel} · ${selected.kind === 'forecast' ? 'Proyeksi beban' : 'Skor stres'} ${selected.value}`
			: ''
	);
	const tooltipWidth = 252;
	const tooltipX = $derived(
		Math.max(PAD.left, Math.min(W - PAD.right - tooltipWidth, selectedX - tooltipWidth / 2))
	);
	const tooltipY = $derived(selectedY > 74 ? selectedY - 46 : selectedY + 16);

	const summaryText = $derived.by(() => {
		const forecastValues = points.filter((p) => p.kind === 'forecast').map((p) => p.value);
		const peak = forecastValues.length > 0 ? Math.max(...forecastValues) : 0;
		return `Grafik prediksi beban stres 7 hari ke depan dari data aktual 7 hari terakhir. Ambang pribadi di ${threshold}, puncak prediksi mencapai ${peak} dengan rentang kepercayaan.`;
	});

	function handleKeydown(e: KeyboardEvent, idx: number) {
		if (e.key === 'ArrowRight') {
			e.preventDefault();
			activeIndex = Math.min(points.length - 1, idx + 1);
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			activeIndex = Math.max(0, idx - 1);
		} else if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			activeIndex = idx;
		}
	}
</script>

<Card padding="lg" class="flex flex-col gap-4 rounded-2xl {className}">
	<div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
		<div class="space-y-0.5">
			<h2 class="font-display text-headline-md font-medium text-heading">
				Proyeksi beban stres · 14 hari
			</h2>
			<p class="text-xs text-ink-2">
				Aktual 7 hari terakhir dan rentang kepercayaan 7 hari ke depan · Skor beban stres (0–100)
			</p>
			{#if previewNotice}
				<p
					class="inline-flex items-center gap-1.5 rounded-full border border-ocean/25 bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-2"
				>
					{previewNotice}
				</p>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-4 text-xs font-medium text-ink-2">
			<span class="inline-flex items-center gap-1.5">
				<span class="h-0.5 w-3.5 rounded-full bg-ocean"></span>
				7 hari lalu (aktual)
			</span>
			<span class="inline-flex items-center gap-1.5">
				<span class="w-3.5 border-t-2 border-dashed border-amber"></span>
				Prediksi 7 hari
			</span>
			<span class="inline-flex items-center gap-1.5">
				<span class="w-3.5 border-t border-dashed border-ink-3"></span>
				Ambang pribadi ({threshold})
			</span>
		</div>
	</div>

	<!-- Chart Stage -->
	<div class="w-full overflow-x-auto rounded-xl border border-border bg-canvas p-3 sm:p-4">
		<svg
			viewBox="0 0 {W} {H}"
			class="h-auto w-full min-w-[640px]"
			role="img"
			aria-label={summaryText}
		>
			<defs>
				<linearGradient id="{uid}-actual-area" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color="var(--ocean)" stop-opacity="0.2" />
					<stop offset="100%" stop-color="var(--ocean)" stop-opacity="0.01" />
				</linearGradient>
				<linearGradient id="{uid}-band-fill" x1="0" y1="0" x2="1" y2="0">
					<stop offset="0%" stop-color="var(--amber)" stop-opacity="0.12" />
					<stop offset="55%" stop-color="var(--amber)" stop-opacity="0.22" />
					<stop offset="100%" stop-color="var(--amber)" stop-opacity="0.14" />
				</linearGradient>
				<mask id="{uid}-forecast-mask">
					<path
						d={forecastPath}
						fill="none"
						stroke="white"
						stroke-width="8"
						stroke-linecap="round"
						class="anim-draw"
						style="--len: 700; animation-delay: 240ms;"
					/>
				</mask>
			</defs>

			<!-- Y-Axis Title -->
			<text
				x={PAD.left}
				y="18"
				text-anchor="start"
				fill="var(--ink-2)"
				font-size="12"
				font-weight="600"
			>
				Skor stres (0–100)
			</text>

			<!-- Horizontal Gridlines (0, 25, 50, 75, 100 — tanpa %) -->
			{#each [100, 75, 50, 25, 0] as tick (tick)}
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

			<!-- Pita Kepercayaan Gradien Lembut -->
			{#if bandPath}
				<path d={bandPath} fill="url(#{uid}-band-fill)" />
			{/if}

			<!-- Area fill bawah garis aktual -->
			{#if actualAreaPath}
				<path d={actualAreaPath} fill="url(#{uid}-actual-area)" />
			{/if}

			<!-- Ambang Waspada Pribadi -->
			<line
				x1={PAD.left}
				y1={thresholdY}
				x2={W - PAD.right}
				y2={thresholdY}
				stroke="var(--ink-3)"
				stroke-width="1.5"
				stroke-dasharray="5 5"
			/>
			<text
				x={PAD.left + 8}
				y={thresholdY - 8}
				text-anchor="start"
				fill="var(--ink-2)"
				font-size="11.5"
				font-weight="500"
				class="font-metric"
			>
				Ambang waspada pribadi ({threshold})
			</text>

			<!-- Pemisah Hari Ini -->
			{#if todayIdx >= 0}
				{@const hx = xPos(todayIdx)}
				<line
					x1={hx}
					y1="28"
					x2={hx}
					y2={PAD.top + innerH}
					stroke="var(--border-strong)"
					stroke-width="1"
				/>
				<rect
					x={hx - 36}
					y="6"
					width="72"
					height="22"
					rx="11"
					fill="var(--surface)"
					stroke="var(--border-strong)"
					stroke-width="1"
				/>
				<text
					x={hx}
					y="21"
					text-anchor="middle"
					fill="var(--heading)"
					font-size="11.5"
					font-weight="600"
					class="font-metric"
				>
					{dividerLabel}
				</text>
			{/if}

			<!-- Garis Aktual (Ocean solid + anim-draw) -->
			{#if actualPath}
				<path
					d={actualPath}
					fill="none"
					stroke="var(--ocean)"
					stroke-width="2.6"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="anim-draw"
					style="--len: 700;"
				/>
			{/if}

			<!-- Garis Prediksi (Amber putus-putus + mask anim-draw) -->
			{#if forecastPath}
				<path
					d={forecastPath}
					fill="none"
					stroke="var(--amber)"
					stroke-width="2.6"
					stroke-dasharray="6 5"
					stroke-linecap="round"
					stroke-linejoin="round"
					mask="url(#{uid}-forecast-mask)"
				/>
			{/if}

			<!-- Guide hairline untuk titik aktif -->
			{#if selected}
				<line
					x1={selectedX}
					y1={selectedY}
					x2={selectedX}
					y2={PAD.top + innerH}
					stroke={selected.kind === 'forecast' ? 'var(--amber)' : 'var(--ocean)'}
					stroke-width="1"
					stroke-dasharray="2 3"
					opacity="0.55"
				/>
			{/if}

			<!-- Titik Data & Target Interaktif -->
			{#each points as p, i (p.date)}
				{@const cx = xPos(i)}
				{@const cy = yPos(p.value)}
				{@const isActive = i === currentIdx}
				<g>
					{#if p.kind === 'actual'}
						<circle
							{cx}
							{cy}
							r={isActive ? 5.5 : i === todayIdx ? 4.5 : 3.2}
							fill="var(--surface)"
							stroke="var(--ocean)"
							stroke-width={isActive ? 2.6 : 2}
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
						{cx}
						{cy}
						r="16"
						fill="transparent"
						role="button"
						tabindex="0"
						aria-label="{p.label} ({p.kind === 'actual'
							? 'aktual'
							: 'prediksi'}): skor {p.value}{p.lower !== undefined
							? `, rentang ${p.lower} hingga ${p.upper}`
							: ''}"
						onmouseenter={() => (activeIndex = i)}
						onfocus={() => (activeIndex = i)}
						onclick={() => (activeIndex = i)}
						onkeydown={(e) => handleKeydown(e, i)}
						class="cursor-pointer"
					/>

					{#if i === 0 || i === points.length - 1 || i === todayIdx || i === defaultIdx || (i % 3 === 0 && i < points.length - 2)}
						<text
							x={cx}
							y={H - 12}
							text-anchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}
							fill={isActive
								? p.kind === 'forecast'
									? 'var(--amber-ink)'
									: 'var(--heading)'
								: i === todayIdx
									? 'var(--heading)'
									: 'var(--ink-3)'}
							font-size="11.5"
							font-weight={isActive || i === todayIdx ? '600' : '500'}
							class="font-metric"
						>
							{p.label}
						</text>
					{/if}
				</g>
			{/each}

			<!-- Floating Deep Ocean Tooltip Pill -->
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

	<!-- Detail Strip untuk layar kecil & pembacaan rentang kepercayaan -->
	{#if selected}
		<div
			class="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 rounded-xl border border-border bg-subtle/60 px-4 py-2.5 text-xs text-ink-2"
		>
			<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
				<span class="font-semibold text-heading">
					{selected.label}
					{offsetLabel} · {selected.kind === 'actual' ? 'Aktual' : 'Prediksi'}
				</span>
				<span>
					{selected.kind === 'forecast' ? 'Proyeksi beban:' : 'Skor stres:'}
					<strong class="font-metric text-heading">{selected.value}</strong>
				</span>
				{#if selected.lower !== undefined && selected.upper !== undefined}
					<span>
						Rentang kepercayaan: <strong class="font-metric text-heading">
							{selected.lower}–{selected.upper}
						</strong>
					</span>
				{/if}
			</div>
			{#if selected.value >= threshold}
				<span class="font-semibold text-amber-ink">Melewati ambang pribadi ({threshold})</span>
			{:else}
				<span class="font-medium text-teal">Di bawah ambang pribadi ({threshold})</span>
			{/if}
		</div>
	{/if}

	<table class="sr-only">
		<caption>Prediksi beban stres 7 hari</caption>
		<thead>
			<tr>
				<th>Tanggal</th>
				<th>Jenis</th>
				<th>Skor</th>
				<th>Rentang</th>
			</tr>
		</thead>
		<tbody>
			{#each points as p (p.date)}
				<tr>
					<td>{p.label}</td>
					<td>{p.kind === 'actual' ? 'Aktual' : 'Prediksi'}</td>
					<td>{p.value}</td>
					<td>{p.lower !== undefined ? `${p.lower}–${p.upper}` : '–'}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</Card>
