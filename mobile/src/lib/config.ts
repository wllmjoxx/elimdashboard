import { useQuery } from '@tanstack/react-query';

import { api } from './api';
import type { AppConfig } from './types';

/**
 * Server settings: version gate, enabled features, captcha key, options.
 */
export function useAppConfig() {
    return useQuery({
        queryKey: ['config'],
        queryFn: () => api<AppConfig>('/config'),
        staleTime: 6 * 60 * 60_000,
    });
}
