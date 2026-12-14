import { animate, inView, stagger } from 'motion';
import type { Action } from 'svelte/action';
import { prefersReducedMotion } from './motion.js';

interface RevealOptions {
	delay?: number;
	y?: number;
}

/** Elemen memudar naik pelan saat masuk viewport. */
export const reveal: Action<HTMLElement, RevealOptions | undefined> = (node, opts) => {
	if (prefersReducedMotion()) return;
	const { delay = 0, y = 12 } = opts ?? {};
	node.style.opacity = '0';
	node.style.transform = `translateY(${y}px)`;
	const stop = inView(
		node,
		() => {
			animate(node, { opacity: 1, transform: 'translateY(0px)' }, { duration: 0.6, delay, ease: [0.2, 0, 0, 1] });
		},
		{ margin: '0px 0px -8% 0px' }
	);
	return { destroy: stop };
};

/** Anak ber-atribut [data-item] muncul berurutan (stagger) saat kontainer terlihat. */
export const revealGroup: Action<HTMLElement, { gap?: number; delay?: number } | undefined> = (node, opts) => {
	if (prefersReducedMotion()) return;
	const { gap = 0.08, delay = 0 } = opts ?? {};
	const items = Array.from(node.querySelectorAll<HTMLElement>('[data-item]'));
	items.forEach((el) => {
		el.style.opacity = '0';
		el.style.transform = 'translateY(14px)';
	});
	const stop = inView(
		node,
		() => {
			animate(items, { opacity: 1, transform: 'translateY(0px)' }, { duration: 0.7, delay: stagger(gap, { startDelay: delay }), ease: [0.2, 0, 0, 1] });
		},
		{ margin: '0px 0px -6% 0px' }
	);
	return { destroy: stop };
};
