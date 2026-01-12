import React, { useEffect, useRef, useCallback } from 'react';
import { Play, Fingerprint } from 'lucide-react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import LightPillar from './LightPillar';
import DecryptedText from './DecryptedText';
import { useGaiaMechanism } from '../contexts/GaiaMechanismContext';
import type { LandingPageViewProps } from './types';

export default function LandingPageView({ phase, setPhase }: LandingPageViewProps) {
    const { connect } = useGaiaMechanism();

    // Local state for hold progress
    const [progress, setProgress] = React.useState(0);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const startTimeRef = useRef<number>(0);
    const completedRef = useRef(false); // Prevent race conditions

    const isHolding = phase === 'SYNCING';

    // Cleanup interval
    const cleanup = useCallback(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    }, []);

    // Start the hold timer
    const startHold = useCallback(() => {
        if (phase !== 'IDLE') return;

        completedRef.current = false;
        setPhase('SYNCING');
        connect(); // Pre-warm connection

        startTimeRef.current = Date.now();
        setProgress(0);
        cleanup();

        intervalRef.current = setInterval(() => {
            const elapsed = Date.now() - startTimeRef.current;
            const newProgress = Math.min(elapsed / 5000, 1); // 5 second hold
            setProgress(newProgress);

            if (newProgress >= 1 && !completedRef.current) {
                completedRef.current = true;
                cleanup();
                if (navigator.vibrate) navigator.vibrate(200);
                // Phase Transition: Go to PRE_TRANSPORT (Black Screen) first
                setPhase('PRE_TRANSPORT');
            }
        }, 16);
    }, [phase, setPhase, connect, cleanup]);

    // Cancel hold - only if not completed
    const cancelHold = useCallback(() => {
        if (completedRef.current) return; // Don't cancel if already completed
        cleanup();
        setProgress(0);
        if (phase === 'SYNCING') {
            setPhase('IDLE');
        }
    }, [phase, setPhase, cleanup]);

    // Cleanup on unmount
    useEffect(() => {
        return cleanup;
    }, [cleanup]);

    // Animation variants
    const containerVariants: Variants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.3,
                delayChildren: 0.5
            }
        }
    };

    const itemVariants: Variants = {
        hidden: { opacity: 0, y: 20 },
        visible: {
            opacity: 1,
            y: 0,
            transition: { type: "spring", stiffness: 50, damping: 20 }
        }
    };

    const glowVariants: Variants = {
        idle: {
            opacity: [0.3, 0.6, 0.3],
            scale: [1, 1.05, 1],
            transition: { duration: 4, repeat: Infinity, ease: "easeInOut" }
        },
        syncing: {
            opacity: [0.3, 0.5, 0.3],
            scale: [1.05, 1.1, 1.05],
            transition: { duration: 1.0, repeat: Infinity, ease: "easeInOut" }
        }
    };

    const percent = Math.floor(progress * 100);

    const handlers = {
        onMouseDown: startHold,
        onMouseUp: cancelHold,
        onMouseLeave: cancelHold,
        onTouchStart: startHold,
        onTouchEnd: cancelHold,
    };

    return (
        <div className="relative w-full h-screen bg-black flex flex-col items-center justify-center overflow-hidden select-none">

            {/* Atmosphere - Pulsing Radial Gradient */}
            <motion.div
                variants={glowVariants}
                initial="idle"
                animate={isHolding ? "syncing" : "idle"}
                className="absolute inset-0 bg-[radial-gradient(circle_at_center,_#309F92_0%,_transparent_60%)] pointer-events-none"
            />

            {/* Background Light Pillar - Intensifies on hold */}
            <div className="absolute inset-0 z-0 transition-opacity duration-1000" style={{ opacity: 0.8 + (progress * 0.2) }}>
                <LightPillar
                    topColor="#309F92"
                    bottomColor="#000000"
                    intensity={0.6 + (progress * 2.0)}
                    pillarWidth={1.5 + (progress * 2.0)}
                    pillarHeight={0.8}
                    pillarRotation={progress * 10}
                />
            </div>

            <motion.div
                className="z-10 text-center space-y-10 p-6 flex flex-col items-center"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
            >
                <motion.div variants={itemVariants}>
                    <h1 className="text-7xl md:text-9xl font-serif text-white tracking-widest mb-2 mix-blend-overlay">
                        <DecryptedText text="G A \ A" animateOn="view" speed={120} />
                    </h1>
                </motion.div>

                <motion.p
                    variants={itemVariants}
                    className="text-[#309F92]/60 text-sm tracking-[0.4em] uppercase font-light"
                >
                    NeoTerra GA\A Interface
                </motion.p>

                <motion.div variants={itemVariants} className="relative">
                    <button
                        {...handlers}
                        className={`group relative w-72 h-16 bg-transparent overflow-hidden rounded-full border-[0.5px] transition-all duration-300 ${isHolding ? 'border-[#309F92] scale-105 shadow-[0_0_50px_rgba(48,159,146,0.6)] cursor-grabbing' : 'border-[#309F92]/40 hover:border-[#309F92] hover:shadow-[0_0_30px_rgba(48,159,146,0.3)] cursor-grab'}`}
                    >
                        {/* Progress Fill */}
                        <div
                            className="absolute inset-0 bg-gradient-to-r from-[#309F92]/20 to-[#309F92]/40 transition-transform duration-100 ease-linear origin-left"
                            style={{
                                transform: `scaleX(${progress})`,
                                filter: `brightness(${1 + progress})`
                            }}
                        ></div>

                        {/* Border Beam Effect */}
                        {isHolding && (
                            <div className="absolute inset-0 rounded-full border-2 border-[#309F92] opacity-80"></div>
                        )}

                        <div className="relative flex items-center justify-center gap-3 w-full h-full text-[#309F92] group-hover:text-white transition-colors duration-300">
                            {isHolding ? (
                                <>
                                    <Fingerprint size={20} className="text-[#309F92]" />
                                    <span className="uppercase tracking-[0.2em] text-xs font-bold font-mono">
                                        Syncing {percent}%
                                    </span>
                                </>
                            ) : (
                                <>
                                    <Play size={16} />
                                    <span className="uppercase tracking-[0.2em] text-xs font-medium">Initialize Connection</span>
                                </>
                            )}
                        </div>
                    </button>

                    {/* Guidance Text */}
                    <AnimatePresence>
                        {!isHolding && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 0.5 }}
                                exit={{ opacity: 0 }}
                                className="absolute -bottom-8 left-0 right-0 text-center"
                            >
                                <span className="text-[10px] text-white tracking-widest uppercase opacity-50">Hold to Sync</span>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </motion.div>
            </motion.div>
        </div>
    );
}
