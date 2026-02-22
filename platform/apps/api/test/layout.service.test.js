import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { fetchPageLayout } from '../src/services/layout.service.js';

// Mock dependencies
vi.mock('axios', () => {
    const mockAxiosInstance = {
        get: vi.fn(),
        post: vi.fn(),
        defaults: { baseURL: '', headers: {} }
    };
    return {
        default: {
            create: vi.fn(() => mockAxiosInstance),
            get: vi.fn(),
            post: vi.fn(),
        }
    };
});
vi.mock('redis', () => ({
    createClient: vi.fn().mockReturnValue({
        on: vi.fn(),
        connect: vi.fn().mockResolvedValue(true),
        get: vi.fn(),
        setEx: vi.fn(),
        flushAll: vi.fn().mockResolvedValue(true),
        isOpen: true,
        quit: vi.fn(),
    }),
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
