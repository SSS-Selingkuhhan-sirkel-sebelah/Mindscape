<script lang="ts">
	import { ArrowLeft, ArrowRight, CircleAlert, ShieldCheck, Sun, Moon, Monitor } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import TextField from '#lib/components/ui/TextField.svelte';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { theme, type ThemeChoice } from '#lib/stores/theme.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';

	let tab = $state<'masuk' | 'daftar'>('masuk');
	let name = $state('');
	let email = $state('');
	let password = $state('');
	let submitting = $state(false);
	let touched = $state(false);
	let formError = $state<string | undefined>(undefined);

	const qaError = $derived(page.url.searchParams.get('state') === 'error');
	const displayError = $derived(
		formError ?? (qaError ? 'Email atau kata sandi belum cocok. Periksa kembali lalu coba lagi.' : undefined)
	);

	const nameErr = $derived(
		touched && tab === 'daftar' && name.trim().length < 2 ? 'Masukkan nama panggilanmu.' : undefined
	);
	const emailErr = $derived(
		touched && (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
			? 'Format email belum sesuai, contoh: rani@mail.com.'
			: undefined
	);
	const passErr = $derived(touched && password.length < 8 ? 'Kata sandi minimal 8 karakter.' : undefined);

	const themeCycle: ThemeChoice[] = ['light', 'dark', 'system'];
	function nextTheme() {
		const idx = themeCycle.indexOf(theme.choice);
		theme.set(themeCycle[(idx + 1) % themeCycle.length]);
	}

	function switchTab(next: 'masuk' | 'daftar') {
		tab = next;
		touched = false;
		formError = undefined;
	}

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		touched = true;
		formError = undefined;
		if (nameErr || emailErr || passErr) return;

		submitting = true;
		setTimeout(() => {
			submitting = false;
			if (tab === 'daftar') {
				toast.push('Akun siap. Atur izin privasimu terlebih dahulu.', 'teal');
				goto('/onboarding');
			} else {
				toast.push('Selamat datang kembali di Mindscape.', 'teal');
				goto('/app');
			}
		}, 450);
	}

	function startDemo() {
		baselineStatus.restoreDemo();
		consent.enableDemo();
		goto('/app');
	}
</script>

<svelte:head>
	<title>{tab === 'masuk' ? 'Masuk' : 'Daftar'} · Mindscape</title>
</svelte:head>

<div class="relative flex min-h-dvh flex-col overflow-x-clip bg-canvas text-ink">
	<!-- Latar atmosferik halus agar efek kaca di kartu login terasa hidup dan menenangkan -->
	<div class="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
		<div
			class="absolute -top-28 left-1/2 h-[340px] w-[680px] -translate-x-1/2 rounded-full bg-ocean/10 blur-3xl"
		></div>
		<div class="absolute right-[-10%] bottom-16 h-[260px] w-[420px] rounded-full bg-teal/10 blur-3xl"></div>
		<WaveArt variant="strip" marker={null} class="opacity-55" />
	</div>

	<!-- Top bar ringkas -->
	<header class="relative z-10 w-full border-b border-border/70 bg-surface/75 backdrop-blur-md">
		<div class="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-2 px-4 sm:px-8">
			<BrandMark href="/" />
			<div class="flex items-center gap-1 sm:gap-2">
				<button
					type="button"
					onclick={nextTheme}
					aria-label="Ganti tema tampilan"
					class="inline-flex size-11 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-subtle hover:text-heading"
				>
					{#if theme.choice === 'light'}
						<Sun class="size-4" aria-hidden="true" />
					{:else if theme.choice === 'dark'}
						<Moon class="size-4" aria-hidden="true" />
					{:else}
						<Monitor class="size-4" aria-hidden="true" />
					{/if}
				</button>
				<a
					href="/"
					class="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-2 transition-colors hover:bg-subtle hover:text-heading"
				>
					<ArrowLeft class="size-4" aria-hidden="true" />
					<span>Beranda</span>
				</a>
			</div>
		</div>
	</header>

	<!-- Single-column terpusat: bersih di desktop & mobile 360px tanpa card info menumpuk -->
	<main class="relative z-10 mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-4 py-8 sm:py-12">
		<article
			aria-label="Form masuk atau daftar akun Mindscape"
			class="auth-glass anim-fade-up flex w-full flex-col gap-5 rounded-[24px] border border-border/80 bg-surface/78 p-6 shadow-lift backdrop-blur-md transition-[border-color,box-shadow,transform] duration-300 hover:border-ocean/35 sm:p-8"
		>
			<!-- Sliding Glassmorphic Tab Switch (Masuk / Daftar) -->
			<div
				role="tablist"
				aria-label="Pilih mode autentikasi"
				class="relative grid grid-cols-2 rounded-full border border-border/80 bg-canvas/70 p-1 backdrop-blur-sm"
			>
				<!-- Indikator kaca meluncur mulus -->
				<span
					aria-hidden="true"
					class="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full border border-ocean/25 bg-surface/90 shadow-soft backdrop-blur-md transition-transform duration-200 ease-[var(--ease-drawer)] {tab ===
					'daftar'
						? 'translate-x-full'
						: 'translate-x-0'}"
				></span>

				<button
					type="button"
					role="tab"
					aria-selected={tab === 'masuk'}
					onclick={() => switchTab('masuk')}
					class="relative z-10 min-h-10 rounded-full text-sm font-semibold transition-colors duration-[var(--dur-state)] {tab ===
					'masuk'
						? 'text-heading'
						: 'text-ink-2 hover:text-heading'}"
				>
					Masuk
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={tab === 'daftar'}
					onclick={() => switchTab('daftar')}
					class="relative z-10 min-h-10 rounded-full text-sm font-semibold transition-colors duration-[var(--dur-state)] {tab ===
					'daftar'
						? 'text-heading'
						: 'text-ink-2 hover:text-heading'}"
				>
					Daftar
				</button>
			</div>

			<header class="space-y-1 text-center">
				<h1 class="font-display text-[26px] leading-[1.22] font-medium text-heading sm:text-[30px]">
					{#if tab === 'masuk'}
						Selamat datang <AccentText>kembali.</AccentText>
					{:else}
						Mulai ruang <AccentText>tenangmu.</AccentText>
					{/if}
				</h1>
				<p class="text-sm text-ink-2">
					{tab === 'masuk' ? 'Lanjutkan ritme harianmu.' : 'Atur izin privasimu sendiri setelah daftar.'}
				</p>
			</header>

			<form onsubmit={handleSubmit} novalidate class="flex flex-col gap-4">
				{#if displayError}
					<div
						role="alert"
						class="flex items-start gap-2.5 rounded-xl border border-amber/50 bg-amber-tint p-3 text-sm text-amber-ink"
					>
						<CircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
						<p>{displayError}</p>
					</div>
				{/if}

				{#if tab === 'daftar'}
					<TextField
						label="Nama panggilan"
						bind:value={name}
						placeholder="Contoh: Rani"
						error={nameErr}
						autocomplete="given-name"
					/>
				{/if}

				<TextField
					label="Email"
					type="email"
					bind:value={email}
					placeholder="rani@mail.com"
					error={emailErr}
					autocomplete="email"
				/>

				<TextField
					label="Kata sandi"
					type="password"
					bind:value={password}
					hint={tab === 'daftar' ? 'Minimal 8 karakter.' : undefined}
					error={passErr}
					autocomplete={tab === 'daftar' ? 'new-password' : 'current-password'}
				/>

				<Button type="submit" variant="deep" shape="pill" block size="lg" loading={submitting} icon={ArrowRight} class="mt-1">
					{tab === 'daftar' ? 'Daftar & atur privasi' : 'Masuk'}
				</Button>
			</form>

			<div class="flex items-center gap-3">
				<span class="h-px flex-1 bg-border/80"></span>
				<span class="font-metric text-[11px] text-ink-3">atau langsung coba</span>
				<span class="h-px flex-1 bg-border/80"></span>
			</div>

			<Button variant="outline" shape="pill" block onclick={startDemo}>
				Coba Mode Demo (30 hari data)
			</Button>
		</article>

		<p class="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-ink-3">
			<ShieldCheck class="size-3.5 shrink-0 text-teal" aria-hidden="true" />
			<span>Isi ketikan tidak pernah direkam · <a href="/bantuan" class="text-teal hover:underline">Layanan bantuan</a></span>
		</p>
	</main>
</div>

<style>
	.auth-glass:hover {
		box-shadow: 0 22px 46px -16px rgba(2, 132, 199, 0.16);
	}
	:global([data-theme='dark']) .auth-glass:hover {
		box-shadow: 0 22px 46px -16px rgba(56, 189, 248, 0.14);
	}
</style>
