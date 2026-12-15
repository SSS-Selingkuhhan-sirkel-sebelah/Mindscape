<script lang="ts">
	import { ArrowLeft, ArrowRight, CircleAlert, Sun, Moon, Monitor } from '@lucide/svelte';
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
	<!-- Latar atmosferik lembut untuk menonjolkan efek glassmorphism -->
	<div class="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
		<div
			class="absolute -top-24 left-1/2 h-[340px] w-[620px] -translate-x-1/2 rounded-full bg-ocean/14 blur-3xl"
		></div>
		<div class="absolute right-[-12%] bottom-16 h-[280px] w-[420px] rounded-full bg-teal/14 blur-3xl"></div>
		<WaveArt variant="strip" marker={null} class="hidden opacity-50 sm:block" />
	</div>

	<!-- Top bar ringkas -->
	<header class="relative z-10 w-full border-b border-border/70 bg-surface/75 backdrop-blur-md">
		<div class="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-2 px-4 sm:h-16 sm:px-8">
			<BrandMark href="/" />
			<div class="flex items-center gap-1 sm:gap-2">
				<button
					type="button"
					onclick={nextTheme}
					aria-label="Ganti tema tampilan"
					class="inline-flex size-10 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-subtle hover:text-heading sm:size-11"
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
					class="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-2 transition-colors hover:bg-subtle hover:text-heading sm:min-h-11"
				>
					<ArrowLeft class="size-4" aria-hidden="true" />
					<span>Beranda</span>
				</a>
			</div>
		</div>
	</header>

	<!-- Mobile: langsung bersih tanpa card agar lega & bebas bug. Desktop (sm+): panel glassmorphism terpusat -->
	<main
		class="relative z-10 mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-start px-5 pt-8 pb-10 sm:justify-center sm:px-4 sm:py-12"
	>
		<section
			aria-label="Form masuk atau daftar akun Mindscape"
			class="auth-glass anim-fade-up flex w-full flex-col gap-5 sm:rounded-[24px] sm:p-8"
		>
			<!-- Tab Masuk / Daftar dengan efek glassmorphism & hover -->
			<div
				role="tablist"
				aria-label="Pilih mode autentikasi"
				class="auth-tablist relative grid grid-cols-2 rounded-full p-1"
			>
				<span
					aria-hidden="true"
					class="auth-tab-pill pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] {tab ===
					'daftar'
						? 'translate-x-full'
						: 'translate-x-0'}"
				></span>

				<button
					type="button"
					role="tab"
					aria-selected={tab === 'masuk'}
					onclick={() => switchTab('masuk')}
					class="auth-tab-btn relative z-10 min-h-10 cursor-pointer rounded-full text-sm font-semibold transition-all duration-200 {tab ===
					'masuk'
						? 'is-active text-heading'
						: 'text-ink-2 hover:text-heading'}"
				>
					Masuk
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={tab === 'daftar'}
					onclick={() => switchTab('daftar')}
					class="auth-tab-btn relative z-10 min-h-10 cursor-pointer rounded-full text-sm font-semibold transition-all duration-200 {tab ===
					'daftar'
						? 'is-active text-heading'
						: 'text-ink-2 hover:text-heading'}"
				>
					Daftar
				</button>
			</div>

			<h1 class="font-display text-center text-[26px] leading-[1.2] font-medium text-heading sm:text-[28px]">
				{#if tab === 'masuk'}
					Selamat datang <AccentText>kembali.</AccentText>
				{:else}
					Buat akun <AccentText>baru.</AccentText>
				{/if}
			</h1>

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
						class="auth-field"
					/>
				{/if}

				<TextField
					label="Email"
					type="email"
					bind:value={email}
					placeholder="rani@mail.com"
					error={emailErr}
					autocomplete="email"
					class="auth-field"
				/>

				<TextField
					label="Kata sandi"
					type="password"
					bind:value={password}
					placeholder={tab === 'daftar' ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
					error={passErr}
					autocomplete={tab === 'daftar' ? 'new-password' : 'current-password'}
					class="auth-field"
				/>

				<Button type="submit" variant="deep" shape="pill" block size="lg" loading={submitting} icon={ArrowRight} class="mt-1">
					{tab === 'daftar' ? 'Daftar' : 'Masuk'}
				</Button>
			</form>

			<div class="flex items-center gap-3">
				<span class="h-px flex-1 bg-border/80"></span>
				<span class="font-metric text-[11px] text-ink-3">atau</span>
				<span class="h-px flex-1 bg-border/80"></span>
			</div>

			<Button
				variant="outline"
				shape="pill"
				block
				onclick={startDemo}
				class="bg-surface/70 backdrop-blur-sm hover:border-ocean/40 hover:bg-surface"
			>
				Coba Mode Demo
			</Button>
		</section>

		<p class="mt-6 text-center text-xs text-ink-3">
			<a href="/bantuan" class="text-teal transition-colors hover:underline underline-offset-4">Butuh bantuan?</a>
		</p>
	</main>
</div>

<style>
	/* Mobile: tanpa card wrapper. Desktop (sm+): kartu glassmorphism dengan hover glow */
	@media (min-width: 640px) {
		.auth-glass {
			background: rgba(255, 255, 255, 0.68);
			border: 1px solid rgba(255, 255, 255, 0.85);
			box-shadow:
				0 20px 44px -18px rgba(11, 53, 71, 0.16),
				inset 0 1px 0 rgba(255, 255, 255, 0.92);
			backdrop-filter: blur(20px) saturate(155%);
			-webkit-backdrop-filter: blur(20px) saturate(155%);
			transition:
				border-color 220ms ease-out,
				box-shadow 220ms ease-out,
				transform 220ms ease-out;
		}
		.auth-glass:hover {
			border-color: rgba(2, 132, 199, 0.34);
			box-shadow:
				0 26px 52px -18px rgba(2, 132, 199, 0.2),
				inset 0 1px 0 rgba(255, 255, 255, 0.98);
		}
		:global([data-theme='dark']) .auth-glass {
			background: rgba(17, 27, 46, 0.66);
			border-color: rgba(148, 163, 184, 0.2);
			box-shadow:
				0 22px 48px -18px rgba(0, 0, 0, 0.55),
				inset 0 1px 0 rgba(255, 255, 255, 0.08);
		}
		:global([data-theme='dark']) .auth-glass:hover {
			border-color: rgba(56, 189, 248, 0.42);
			box-shadow:
				0 26px 54px -18px rgba(56, 189, 248, 0.18),
				inset 0 1px 0 rgba(255, 255, 255, 0.12);
		}
		@media (prefers-color-scheme: dark) {
			:global([data-theme='system']) .auth-glass {
				background: rgba(17, 27, 46, 0.66);
				border-color: rgba(148, 163, 184, 0.2);
				box-shadow:
					0 22px 48px -18px rgba(0, 0, 0, 0.55),
					inset 0 1px 0 rgba(255, 255, 255, 0.08);
			}
			:global([data-theme='system']) .auth-glass:hover {
				border-color: rgba(56, 189, 248, 0.42);
				box-shadow:
					0 26px 54px -18px rgba(56, 189, 248, 0.18),
					inset 0 1px 0 rgba(255, 255, 255, 0.12);
			}
		}
	}

	/* Glassmorphism pada tab switch Masuk / Daftar */
	.auth-tablist {
		background: rgba(255, 255, 255, 0.52);
		border: 1px solid rgba(203, 213, 225, 0.78);
		box-shadow:
			inset 0 1px 2px rgba(11, 53, 71, 0.06),
			0 8px 20px -12px rgba(11, 53, 71, 0.16);
		backdrop-filter: blur(16px) saturate(160%);
		-webkit-backdrop-filter: blur(16px) saturate(160%);
	}
	.auth-tab-pill {
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, rgba(240, 249, 255, 0.86) 100%);
		border: 1px solid rgba(2, 132, 199, 0.28);
		box-shadow:
			0 6px 16px -6px rgba(2, 132, 199, 0.28),
			inset 0 1px 0 rgba(255, 255, 255, 1);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
	}
	.auth-tab-btn:not(.is-active):hover {
		background: rgba(255, 255, 255, 0.55);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
	}

	:global([data-theme='dark']) .auth-tablist {
		background: rgba(15, 23, 42, 0.56);
		border-color: rgba(148, 163, 184, 0.22);
		box-shadow:
			inset 0 1px 2px rgba(0, 0, 0, 0.35),
			0 8px 20px -12px rgba(0, 0, 0, 0.48);
	}
	:global([data-theme='dark']) .auth-tab-pill {
		background: linear-gradient(180deg, rgba(30, 48, 78, 0.92) 0%, rgba(17, 27, 46, 0.84) 100%);
		border-color: rgba(56, 189, 248, 0.42);
		box-shadow:
			0 6px 16px -6px rgba(56, 189, 248, 0.24),
			inset 0 1px 0 rgba(255, 255, 255, 0.14);
	}
	:global([data-theme='dark']) .auth-tab-btn:not(.is-active):hover {
		background: rgba(255, 255, 255, 0.08);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
	}

	@media (prefers-color-scheme: dark) {
		:global([data-theme='system']) .auth-tablist {
			background: rgba(15, 23, 42, 0.56);
			border-color: rgba(148, 163, 184, 0.22);
			box-shadow:
				inset 0 1px 2px rgba(0, 0, 0, 0.35),
				0 8px 20px -12px rgba(0, 0, 0, 0.48);
		}
		:global([data-theme='system']) .auth-tab-pill {
			background: linear-gradient(180deg, rgba(30, 48, 78, 0.92) 0%, rgba(17, 27, 46, 0.84) 100%);
			border-color: rgba(56, 189, 248, 0.42);
			box-shadow:
				0 6px 16px -6px rgba(56, 189, 248, 0.24),
				inset 0 1px 0 rgba(255, 255, 255, 0.14);
		}
		:global([data-theme='system']) .auth-tab-btn:not(.is-active):hover {
			background: rgba(255, 255, 255, 0.08);
			box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
		}
	}

	/* Input glass halus + hover border */
	:global(.auth-field input) {
		background-color: color-mix(in srgb, var(--surface) 78%, transparent);
		backdrop-filter: blur(8px);
		transition:
			border-color 150ms ease-out,
			background-color 150ms ease-out,
			box-shadow 150ms ease-out;
	}
	:global(.auth-field input:hover) {
		border-color: color-mix(in srgb, var(--ocean) 48%, var(--border-strong));
		background-color: color-mix(in srgb, var(--surface) 92%, transparent);
	}
	:global(.auth-field input:focus-visible) {
		background-color: var(--surface);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--ocean) 16%, transparent);
	}
</style>
