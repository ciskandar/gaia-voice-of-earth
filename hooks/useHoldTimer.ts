import { useState, useRef, useCallback } from 'react';

export function useHoldTimer(durationMs: number = 5000, onComplete?: () => void) {
    const [progress, setProgress] = useState(0); // 0 to 1
    const [isHolding, setIsHolding] = useState(false);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);
    const startTimeRef = useRef<number>(0);

    const startHold = useCallback(() => {
        if (isHolding) return;

        setIsHolding(true);
        startTimeRef.current = Date.now();
        setProgress(0);

        if (intervalRef.current) clearInterval(intervalRef.current);

        intervalRef.current = setInterval(() => {
            const elapsed = Date.now() - startTimeRef.current;
            const newProgress = Math.min(elapsed / durationMs, 1);

            setProgress(newProgress);

            if (newProgress >= 1) {
                if (intervalRef.current) clearInterval(intervalRef.current);
                setIsHolding(false);
                if (onComplete) onComplete();
            }
        }, 16); // ~60fps updates
    }, [durationMs, onComplete, isHolding]);

    const cancelHold = useCallback(() => {
        if (intervalRef.current) clearInterval(intervalRef.current);
        setIsHolding(false);
        setProgress(0);
    }, []);

    return {
        progress,
        isHolding,
        startHold,
        cancelHold,
        handlers: {
            onMouseDown: startHold,
            onMouseUp: cancelHold,
            onMouseLeave: cancelHold,
            onTouchStart: startHold,
            onTouchEnd: cancelHold,
        }
    };
}
