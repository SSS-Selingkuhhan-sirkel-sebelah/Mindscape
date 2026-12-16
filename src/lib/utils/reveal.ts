import { animate, inView, stagger } from 'motion';
import type { Action } from 'svelte/action';
import { prefersReducedMotion } from './motion.js';

interface RevealOptions {
	delay?: number;
	y?: number;
}

function isNearViewport(el: HTMLElement): boolean {
	const rect = el.getBoundingClientRect();
	const vh = window.innerHeight || document.documentElement.clientHeight || 900;
	return rect.top < vh * 1.05 && rect.bottom > -40;
}

/** Elemen memudar naik pelan saat masuk viewport. Tidak pernah tertahan di opacity 0. */
export const reveal: Action<HTMLElement, RevealOptions | undefined> = (node, opts) => {
	if (prefersReducedMotion()) return;
	const { delay = 0, y = 10 } = opts ?? {};
	let revealed = false;

	const show = () => {
		if (revealed) return;
		revealed = true;
		animate(
			node,
			{ opacity: 1, transform: 'translateY(0px)' },
			{ duration: 0.45, delay, ease: [0.2, 0, 0, 1] }
		);
	};

	if (isNearViewport(node)) {
		node.style.opacity = '0';
		node.style.transform = `translateY(${y}px)`;
		const raf = requestAnimationFrame(show);
		return {
			destroy() {
				cancelAnimationFrame(raf);
			}
		};
	}

	node.style.opacity = '0';
	node.style.transform = `translateY(${y}px)`;
	const stop = inView(node, show, { margin: '0px 0px 80px 0px' });
	// Pengaman: bila IntersectionObserver tidak terpicu pada layout dinamis, pastikan konten tetap terlihat.
	const safetyTimer = window.setTimeout(show, 700 + Math.round(delay * 1000));

	return {
		destroy() {
			stop();
			window.clearTimeout(safetyTimer);
		}
	};
};

/** Anak ber-atribut [data-item] muncul berurutan (stagger) saat kontainer terlihat. */
export const revealGroup: Action<HTMLElement, { gap?: number; delay?: number } | undefined> = (node, opts) => {
	if (prefersReducedMotion()) return;
	const { gap = 0.06, delay = 0 } = opts ?? {};
	const items = Array.from(node.querySelectorAll<HTMLElement>('[data-item]'));
	if (items.length === 0) return;

	let revealed = false;
	const show = () => {
		if (revealed) return;
		revealed = true;
		animate(
			items,
			{ opacity: 1, transform: 'translateY(0px)' },
			{ duration: 0.5, delay: stagger(gap, { startDelay: delay }), ease: [0.2, 0, 0, 1] }
		);
	};

	items.forEach((el) => {
		el.style.opacity = '0';
		el.style.transform = 'translateY(10px)';
	});

	if (isNearViewport(node)) {
		const raf = requestAnimationFrame(show);
		return {
			destroy() {
				cancelAnimationFrame(raf);
			}
		};
	}

	const stop = inView(node, show, { margin: '0px 0px 80px 0px' });
	const safetyTimer = window.setTimeout(show, 750 + Math.round(delay * 1000));

	return {
		destroy() {
			stop();
			window.clearTimeout(safetyTimer);
		}
	};
};
