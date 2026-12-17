/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
import { describe, expect, it } from 'bun:test';
import { getSceneConfig, type SceneVariant } from './checkinScene.js';

const VARIANTS: SceneVariant[] = [1, 2, 3, 'thanks'];

describe('checkinScene', () => {
	// Feature: checkin-card-flow, Property 12: Posisi matahari valid dan bergerak maju sepanjang kartu
	// **Validates: Requirements 16.14, 16.15**
	it('Property 12: sunX/sunY berada dalam 0..100 dan glow dalam 0..1 untuk semua varian', () => {
		for (const v of VARIANTS) {
			const { sunX, sunY, glow } = getSceneConfig(v);
			expect(Number.isFinite(sunX)).toBe(true);
			expect(Number.isFinite(sunY)).toBe(true);
			expect(Number.isFinite(glow)).toBe(true);
			expect(sunX).toBeGreaterThanOrEqual(0);
			expect(sunX).toBeLessThanOrEqual(100);
			expect(sunY).toBeGreaterThanOrEqual(0);
			expect(sunY).toBeLessThanOrEqual(100);
			expect(glow).toBeGreaterThanOrEqual(0);
			expect(glow).toBeLessThanOrEqual(1);
		}
	});

	// Feature: checkin-card-flow, Property 12: Posisi matahari valid dan bergerak maju sepanjang kartu
	// **Validates: Requirements 16.14, 16.15**
	it('Property 12: sunX meningkat ketat dari varian 1 ke 2 ke 3', () => {
		const s1 = getSceneConfig(1);
		const s2 = getSceneConfig(2);
		const s3 = getSceneConfig(3);
		expect(s1.sunX).toBeLessThan(s2.sunX);
		expect(s2.sunX).toBeLessThan(s3.sunX);
	});

	// Feature: checkin-card-flow, Property 12: Posisi matahari valid dan bergerak maju sepanjang kartu
	// **Validates: Requirements 16.14, 16.15**
	it('Property 12: sunY varian 2 lebih kecil (lebih tinggi) daripada varian 1 dan 3', () => {
		const s1 = getSceneConfig(1);
		const s2 = getSceneConfig(2);
		const s3 = getSceneConfig(3);
		expect(s2.sunY).toBeLessThan(s1.sunY);
		expect(s2.sunY).toBeLessThan(s3.sunY);
	});

	it('mengembalikan salinan sehingga perubahan hasil tidak memengaruhi pemanggilan berikutnya', () => {
		const a = getSceneConfig(1);
		a.sunX = 99;
		expect(getSceneConfig(1).sunX).not.toBe(99);
	});
});
