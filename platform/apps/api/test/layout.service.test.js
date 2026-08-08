import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { fetchPageLayout } from '../src/services/layout.service.js';

// Mock dependencies
vi.mock('axios', () => {
    const mockAxiosInstance = {
        get: vi.fn(),
        post: vi.fn(),
        defaults: { baseURL: '', headers: {} },
        interceptors: {
            request: { use: vi.fn((fn) => fn), eject: vi.fn() },
            response: { use: vi.fn((fn) => fn), eject: vi.fn() }
        }
    };
    return {
        default: {
            create: vi.fn(() => mockAxiosInstance),
            get: vi.fn(),
            post: vi.fn(),
        }
    };
});
vi.mock('ioredis', () => ({
    Redis: vi.fn().mockImplementation(() => ({
        on: vi.fn().mockReturnThis(),
        get: vi.fn().mockResolvedValue(null),
        set: vi.fn().mockResolvedValue('OK'),
        setEx: vi.fn().mockResolvedValue('OK'),
        del: vi.fn().mockResolvedValue(1),
        flushAll: vi.fn().mockResolvedValue('OK'),
        quit: vi.fn().mockResolvedValue('OK'),
        disconnect: vi.fn(),
        status: 'ready',
        ttl: vi.fn().mockResolvedValue(-1),
        expire: vi.fn().mockResolvedValue(1),
        keys: vi.fn().mockResolvedValue([]),
        mget: vi.fn().mockResolvedValue([]),
        mset: vi.fn().mockResolvedValue('OK'),
    })),
}));
vi.mock('../src/utils/logger.js', () => ({
    logger: {
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        debug: vi.fn()
    }
}));

describe('Layout Service A/B Testing Integration', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should inject Artemis blocks correctly with visitorId', async () => {
        // 1. Mock Strapi Response
        const strapiMockLayout = [
            { __component: 'blocks.hero-section', title: 'Hero' },
            { __component: 'blocks.artemis-block', project_id: 'proj_123' }
        ];

        // We've moved the mock to top level vi.mock, but we need to reset implementations
        const mockAxiosInstance = axios.create();

        axios.get.mockImplementation((url) => {
            // Mock Artemis API sidecar resolve
            if (url.includes('proj_123')) {
                return Promise.resolve({
                    data: {
                        success: true,
                        instances: [{ id: 'inst_abc', variant: 'B', pluginName: 'acme-hero' }]
                    }
                });
            }
            return Promise.reject(new Error('Not found'));
        });

        // Mock Strapi API Fetch
        mockAxiosInstance.get.mockResolvedValueOnce({
            status: 200,
            data: { data: [{ layout: strapiMockLayout }] }
        });

        // Mock Saleor API Fetch
        mockAxiosInstance.post.mockResolvedValueOnce({
            data: { data: { products: { edges: [] } } }
        });

        const visitorId = 'user-variant-b';
        const result = await fetchPageLayout('home', visitorId);

        // Assertions
        expect(result).toBeDefined();
        expect(result.length).toBe(2);
        expect(result[1].artemisPlugins).toBeDefined();
        expect(result[1].artemisPlugins[0].variant).toBe('B');

        // Ensure visitorId was passed to Artemis
        expect(axios.get).toHaveBeenCalledWith(
            expect.stringContaining('visitorId=user-variant-b'),
            expect.any(Object)
        );
    });
});
