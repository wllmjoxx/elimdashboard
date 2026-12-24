import { createContext, useContext } from 'react';

/**
 * Height of the glass tab bar that floats over the bottom of tab screens,
 * so scrolling content can end above it. 0 outside the tabs.
 */
export const TabBarInset = createContext(0);

export function useTabBarInset(): number {
    return useContext(TabBarInset);
}
