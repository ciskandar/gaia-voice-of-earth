import React, { useEffect, useRef, useCallback } from 'react';
import type { DecryptedTextProps } from './types';

const DEFAULT_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890!@#$%^&*()_+';

export default function DecryptedText({
    text,
    speed = 50,
    characters = DEFAULT_CHARACTERS,
    className = '',
    parentClassName = '',
    animateOn = 'hover',
}: DecryptedTextProps) {
    const [displayText, setDisplayText] = React.useState(text);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const iterationRef = useRef(0);

    const cleanup = useCallback(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    }, []);

    const scramble = useCallback(() => {
        cleanup();
        iterationRef.current = 0;

        intervalRef.current = setInterval(() => {
            const iteration = iterationRef.current;

            setDisplayText(
                text
                    .split('')
                    .map((char, index) => {
                        if (char === ' ') return ' ';
                        if (index < iteration) return text[index];
                        return characters[Math.floor(Math.random() * characters.length)];
                    })
                    .join('')
            );

            if (iteration >= text.length) {
                cleanup();
            }

            iterationRef.current += 1 / 3;
        }, speed);
    }, [text, speed, characters, cleanup]);

    // Animate on view
    useEffect(() => {
        if (animateOn === 'view') {
            scramble();
        }
        return cleanup;
    }, [animateOn, text, scramble, cleanup]);

    // Reset display text when text prop changes
    useEffect(() => {
        if (animateOn !== 'view') {
            setDisplayText(text);
        }
    }, [text, animateOn]);

    const handleMouseEnter = () => {
        if (animateOn === 'hover') {
            scramble();
        }
    };

    return (
        <span
            className={parentClassName}
            onMouseEnter={handleMouseEnter}
        >
            <span className={className}>{displayText}</span>
        </span>
    );
}
