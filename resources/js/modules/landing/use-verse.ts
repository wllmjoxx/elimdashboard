import {
    type PointerEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import { type Verse, verses } from './verses';

/** Resting on the header, not just passing over it. */
const REST = 350;
const TAPPED = 8000;

/**
 * A verse in the header while the mouse rests on it; on a phone after a tap
 * on the black bar. Each time another one.
 */
export function useVerse() {
    const [verse, setVerse] = useState<Verse>(verses[0]);
    const [open, setOpen] = useState(false);
    const timer = useRef<number | undefined>(undefined);

    const after = (action: () => void, delay: number) => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(action, delay);
    };
    const show = useCallback(() => {
        setVerse((last) => {
            const others = verses.filter((item) => item !== last);

            return others[Math.floor(Math.random() * others.length)];
        });
        setOpen(true);
    }, []);

    useEffect(() => () => window.clearTimeout(timer.current), []);

    return {
        verse,
        open,
        hover: {
            onPointerEnter: (event: PointerEvent) => {
                if (event.pointerType === 'mouse') {
                    after(show, open ? 0 : REST);
                }
            },
            onPointerLeave: (event: PointerEvent) => {
                if (event.pointerType === 'mouse') {
                    after(() => setOpen(false), 180);
                }
            },
        },
        tap: () => {
            if (open) {
                window.clearTimeout(timer.current);
                setOpen(false);
            } else {
                show();
                after(() => setOpen(false), TAPPED);
            }
        },
    };
}
