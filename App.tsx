import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LandingPageView,
  OrbInterfaceView,
  TransportSequence,
  type AppPhase
} from './components';
import { GaiaMechanismProvider } from './contexts/GaiaMechanismContext';

export default function App() {
  const [phase, setPhase] = useState<AppPhase>('IDLE');

  // Auto-advance PRE_TRANSPORT -> TRANSPORT
  React.useEffect(() => {
    if (phase === 'PRE_TRANSPORT') {
      const timer = setTimeout(() => {
        setPhase('TRANSPORT');
      }, 500); // 500ms Black Screen
      return () => clearTimeout(timer);
    }
  }, [phase]);

  return (
    <GaiaMechanismProvider>
      <div className="relative w-full h-screen bg-black overflow-hidden">
        <AnimatePresence mode="wait">
          {phase === 'IDLE' || phase === 'SYNCING' ? (
            <motion.div
              key="landing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.8, ease: "easeInOut" } }}
              className="absolute inset-0 z-10"
            >
              <LandingPageView phase={phase} setPhase={setPhase} />
            </motion.div>
          ) : phase === 'PRE_TRANSPORT' ? (
            <motion.div
              key="black"
              initial={{ opacity: 1 }} // Already black from Landing exit
              animate={{ opacity: 1 }}
              exit={{ opacity: 1 }}
              transition={{ duration: 0 }}
              className="absolute inset-0 z-50 bg-black"
            />
          ) : phase === 'TRANSPORT' ? (
            <motion.div
              key="transport"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.0 }}
              className="absolute inset-0 z-20 bg-black"
            >
              <TransportSequence onComplete={() => setPhase('ALIVE')} />
            </motion.div>
          ) : phase === 'ALIVE' ? (
            <motion.div
              key="orb"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 2.0 }}
              className="absolute inset-0 z-10"
            >
              <OrbInterfaceView />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </GaiaMechanismProvider>
  );
}