import { expect, test } from '@playwright/test';
import {
    formatNumberedCases,
    groupNumberedCases,
    injectNumberedCases,
} from '../../../reporters/numbered-cases';

const cases = [
    {
        category: 'Login functionality',
        title: 'rejects a bad password',
        file: 'tests/e2e/login/login.spec.ts',
        line: 40,
        status: 'failed' as const,
    },
    {
        category: 'Account API',
        title: 'Generate token for API-created user',
        file: 'tests/api/account/account-api.spec.ts',
        line: 13,
        status: 'passed' as const,
    },
    {
        category: 'Login functionality',
        title: 'Verify login page elements are displayed',
        file: 'tests/e2e/login/login.spec.ts',
        line: 15,
        status: 'passed' as const,
    },
    {
        category: 'Login functionality',
        title: 'logs in after a retry',
        file: 'tests/e2e/login/login.spec.ts',
        line: 50,
        status: 'flaky' as const,
    },
];

test.describe('Numbered category report', { tag: ['@offline'] }, () => {
    test('groups cases by category, counts them, and numbers each group from 1', () => {
        const groups = groupNumberedCases(cases);

        expect(groups.map((group) => [group.name, group.cases.length])).toEqual([
            ['Account API', 1],
            ['Login functionality', 3],
        ]);
        expect(groups[1]?.cases.map((testCase) => [testCase.number, testCase.title])).toEqual([
            [1, 'rejects a bad password'],
            [2, 'logs in after a retry'],
            [3, 'Verify login page elements are displayed'],
        ]);
    });

    test('prints the category counts and the numbers', () => {
        const text = formatNumberedCases(groupNumberedCases(cases));

        expect(text).toContain('Account API (1 test case, 1 passed, 0 failed, 0 flaky)');
        expect(text).toContain('Login functionality (3 test cases, 1 passed, 1 failed, 1 flaky)');
        expect(text).toContain('1. rejects a bad password — failed');
        expect(text).toContain('2. logs in after a retry — flaky');
        expect(text).toContain('3. Verify login page elements are displayed — passed');
    });

    test('adds the category counts and numbers to the Playwright report once', () => {
        const html = '<html><body><div id="root"></div></body></html>';
        const injected = injectNumberedCases(html);

        expect(injected).toContain('data-numbered-cases');
        expect(injected).toContain('.chip-header-allow-selection');
        expect(injected).toContain('.test-file-title');
        expect(injected).toContain('outcome-unexpected');
        expect(injected).toContain('passed');
        expect(injected).toContain('flaky');
        expect(injectNumberedCases(injected)).toBe(injected);
    });
});
