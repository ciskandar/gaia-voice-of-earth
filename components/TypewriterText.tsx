import React, { useState, useEffect, useRef, useCallback } from 'react';

interface TypewriterTextProps {
    text: string;
    speed?: number; // ms per character
    onComplete?: () => void;
    className?: string;
}

export default function TypewriterText({
    text,
    speed = 20,
    onComplete,
    className = ''
}: TypewriterTextProps) {
    const [displayedText, setDisplayedText] = useState('');
    const [isComplete, setIsComplete] = useState(false);

    // Refs to hold mutable state without triggering re-renders
    const indexRef = useRef(0);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const onCompleteRef = useRef(onComplete);

    // Keep onComplete ref current
    useEffect(() => {
        onCompleteRef.current = onComplete;
    }, [onComplete]);

    // Cleanup helper
    const cleanup = useCallback(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    }, []);

    // Effect to handle text changes
    useEffect(() => {
        // Reset state
        setDisplayedText('');
        setIsComplete(false);
        indexRef.current = 0;
        cleanup();

        if (!text) {
            setIsComplete(true);
            onCompleteRef.current?.();
            return;
        }

        // Start typing loop
        intervalRef.current = setInterval(() => {
            const currentIndex = indexRef.current;

            if (currentIndex < text.length) {
                setDisplayedText(prev => text.slice(0, currentIndex + 1));
                indexRef.current++;
            } else {
                cleanup();
                setIsComplete(true);
                onCompleteRef.current?.();
            }
        }, speed);

        return cleanup;
    }, [text, speed, cleanup]);

    return (
        <span className={className}>
            {displayedText}
            {!isComplete && (
                <span className="inline-block w-0.5 h-[1em] ml-0.5 align-middle animate-pulse bg-[#309F92]" />
            )}
        </span>
    );
}
