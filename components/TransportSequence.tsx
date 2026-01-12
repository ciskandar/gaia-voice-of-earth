import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Hyperspeed from './Hyperspeed';
import type { TransportSequenceProps } from './types';

export default function TransportSequence({ onComplete }: TransportSequenceProps) {
    const [stage, setStage] = useState<'hyperspeed' | 'black'>('hyperspeed');

    useEffect(() => {
        // Timeline:
        // 0s-4s:   Hyperspeed (Fade Out at end)
        // 4s-4.5s: Pitch Black
        // 4.5s:    Complete (ALIVE)

        const timer1 = setTimeout(() => setStage('black'), 4000);
        const timer2 = setTimeout(() => onComplete(), 4500);

        return () => {
            clearTimeout(timer1);
            clearTimeout(timer2);
        };
    }, [onComplete]);

    return (
        <div className="absolute inset-0 z-50 bg-black overflow-hidden flex items-center justify-center">

            {/* Stage 1: HYPERSPEED */}
            <AnimatePresence mode="wait">
                {stage === 'hyperspeed' && (
                    <motion.div
                        key="hyperspeed"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 1.0 }}
                        className="absolute inset-0"
                    >
                        <Hyperspeed effectOptions={{ speedUp: 50, distortion: 'deepDistortion' }} />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Stage 2: PITCH BLACK (Transition to Orb happens after this) */}
            {stage === 'black' && (
                <div className="absolute inset-0 bg-black z-[70]" />
            )}

        </div>
    );
}
