<script lang="ts">
	import { getSceneConfig, type SceneVariant } from '#lib/utils/checkinScene.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';

	type Props = { variant: SceneVariant };
	let { variant }: Props = $props();

	const uid = $props.id();
	const VIEW_W = 640;
	const VIEW_H = 360;

	const scene = $derived(getSceneConfig(variant));
	const sunTransform = $derived(
		`translate(${((scene.sunX / 100) * VIEW_W).toFixed(1)}px, ${((scene.sunY / 100) * VIEW_H).toFixed(1)}px)`
	);
	const ms = $derived(motionSafe(DURATION.drawer));
</script>

<div
	aria-hidden="true"
	class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
>
	<svg
		viewBox="0 0 {VIEW_W} {VIEW_H}"
		preserveAspectRatio="xMidYMax slice"
		class="h-full w-full"
		focusable="false"
	>
		<defs>
			<linearGradient id="{uid}-sky" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color="var(--ocean)" stop-opacity="0" />
				<stop offset="1" stop-color="var(--ocean)" stop-opacity="0.14" />
			</linearGradient>
			<radialGradient id="{uid}-halo">
				<stop offset="0" stop-color="var(--wave-amber)" stop-opacity="0.55" />
				<stop offset="1" stop-color="var(--wave-amber)" stop-opacity="0" />
			</radialGradient>
		</defs>

		<!-- Langit -->
		<rect width={VIEW_W} height={VIEW_H} fill="url(#{uid}-sky)" />

		<!-- Matahari dan halo -->
		<g style="transform: {sunTransform}; transition: transform {ms}ms cubic-bezier(0.2, 0, 0, 1);">
			<circle
				r="96"
				fill="url(#{uid}-halo)"
				style="opacity: {scene.glow}; transition: opacity {ms}ms cubic-bezier(0.2, 0, 0, 1);"
			/>
			<circle r="26" fill="var(--wave-amber)" fill-opacity="0.9" />
		</g>

		<!-- Bukit jauh -->
		<path
			d="M0 250 C70 214 140 208 220 232 C300 256 360 206 440 214 C520 222 580 240 640 224 L640 360 L0 360 Z"
			fill="var(--ocean)"
			fill-opacity="0.1"
		/>

		<!-- Bukit dekat -->
		<path
			d="M0 280 C90 250 170 258 250 272 C330 286 400 250 480 256 C550 262 600 276 640 266 L640 360 L0 360 Z"
			fill="var(--teal)"
			fill-opacity="0.14"
		/>

		<!-- Gelombang jauh -->
		<g class="scene-wave-b">
			<path
				d="M-40 304 C20 292 80 292 140 304 C200 316 260 316 320 304 C380 292 440 292 500 304 C560 316 620 316 680 304 L680 360 L-40 360 Z"
				fill="var(--wave-teal)"
				fill-opacity="0.22"
			/>
		</g>

		<!-- Gelombang dekat -->
		<g class="scene-wave-a">
			<path
				d="M-40 326 C20 314 80 314 140 326 C200 338 260 338 320 326 C380 314 440 314 500 326 C560 338 620 338 680 326 L680 360 L-40 360 Z"
				fill="var(--teal)"
				fill-opacity="0.2"
				stroke="var(--wave-baseline)"
				stroke-width="1.5"
			/>
		</g>
	</svg>

	<!-- Pemudaran ke warna permukaan Card pada ±55% bagian atas -->
	<div
		class="absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-surface via-surface/80 to-transparent"
	></div>
</div>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.scene-wave-a {
			animation: wave-drift 16s ease-in-out infinite alternate;
		}
		.scene-wave-b {
			animation: wave-drift-slow 22s ease-in-out infinite alternate;
		}
	}
</style>
