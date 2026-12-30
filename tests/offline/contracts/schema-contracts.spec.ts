import { test, expect } from '@playwright/test';
import {
    CreatedUserEnvelopeSchema,
    CreateUserResponseSchema,
    TokenEnvelopeSchema,
} from '@schemas/account.schema';
import { BookSchema } from '@schemas/book.schema';
import { parseApiResponse } from '@utils/schema-validators';
import booksList from '../recorded/books-list.json';
import createdUser from '../recorded/created-user.json';
import tokenSuccess from '../recorded/token-success.json';

// These check how strict our own schemas are. Changes in the live DemoQA API are
// caught by the specs in tests/api.
test.describe(
    'Schema strictness (offline)',
    {
        tag: ['@offline', '@contract'],
    },
    () => {
        test('an added field fails the strict book contract', () => {
            const drifted = { ...booksList.books[0], rating: 5 };

            expect(() => parseApiResponse(BookSchema, drifted)).toThrow(/rating/);
        });

        test('setup envelopes tolerate added fields that the strict contracts reject', () => {
            const drifted = { ...createdUser, loyaltyTier: 'gold' };

            expect(() => parseApiResponse(CreateUserResponseSchema, drifted)).toThrow(
                /loyaltyTier/
            );
            expect(parseApiResponse(CreatedUserEnvelopeSchema, drifted).userID).toBe(
                createdUser.userID
            );
            expect(
                parseApiResponse(TokenEnvelopeSchema, { ...tokenSuccess, scope: 'all' }).token
            ).toBe(tokenSuccess.token);
        });

        test('setup envelopes still reject a missing required field', () => {
            expect(() => parseApiResponse(CreatedUserEnvelopeSchema, { username: 'x' })).toThrow(
                /userID/
            );
        });
    }
);
