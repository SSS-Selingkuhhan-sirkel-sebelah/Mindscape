/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import { demoDataAllowed, sessionStorageKey } from './session.js';

describe('session isolation', () => {
	test('demo data only allowed for guest and demo', () => {
		expect(demoDataAllowed('guest')).toBe(true);
		expect(demoDataAllowed('demo')).toBe(true);
		expect(demoDataAllowed('account')).toBe(false);
		expect(demoDataAllowed('resolving')).toBe(false);
	});

	test('storage keys never collide across identities', () => {
		expect(sessionStorageKey('k', null)).toBe('k');
		expect(sessionStorageKey('k', 'user-a')).toBe('k:account:user-a');
		expect(sessionStorageKey('k', 'user-a', true)).toBe('k:demo:user-a');
		expect(sessionStorageKey('k', 'user-a')).not.toBe(sessionStorageKey('k', 'user-b'));
	});
});
