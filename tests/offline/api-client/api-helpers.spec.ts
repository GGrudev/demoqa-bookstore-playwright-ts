import { test, expect } from '../stub-fixtures';
import { TestDataBuilder } from '@config/test-data';
import errorIsbnNotAvailable from '../recorded/error-isbn-not-available.json';

test.describe(
    'ApiHelpers client (offline)',
    {
        tag: ['@offline', '@api-client'],
    },
    () => {
        test('returns error payloads verbatim instead of throwing', async ({
            stubApi,
            stubServer,
        }) => {
            stubServer.queueResponse({ status: 400, body: errorIsbnNotAvailable });

            const response = await stubApi.getBookByIsbn(TestDataBuilder.unavailableIsbn);

            expect(response.status).toBe(400);
            expect(response.body).toEqual(errorIsbnNotAvailable);
        });

        test('rejects an invalid outgoing payload before it reaches the network', async ({
            stubApi,
            stubServer,
        }) => {
            await expect(
                stubApi.addBooksToUser('', 'stub-bearer-token', ['9781449325862'])
            ).rejects.toThrow(/userId/);
            expect(stubServer.requests).toHaveLength(0);
        });
    }
);
