import React, { useState, useRef, useEffect } from 'react';
import {
    Send, Camera, MapPin,
    Settings, Globe, Sparkles, X, AudioWaveform
} from 'lucide-react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import OGLOrb from './OGLOrb';
import StarField from './StarField';
import DecryptedText from './DecryptedText';
import TypewriterText from './TypewriterText';
import { useGaiaMechanism } from '../contexts/GaiaMechanismContext';
import { generateTextContent } from '../services/geminiService';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { THEME, CONVERSATION_STARTERS, type GroundingChunk, type ChatMessage } from './types';

// Custom Voice Icon (Vertical Bars)
const VoiceIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="8" width="3" height="8" rx="1.5" fill="currentColor" />
        <rect x="10.5" y="4" width="3" height="16" rx="1.5" fill="currentColor" />
        <rect x="17" y="8" width="3" height="8" rx="1.5" fill="currentColor" />
    </svg>
);

export default function OrbInterfaceView() {
    const [inputText, setInputText] = useState('');
    const [messages, setMessages] = useLocalStorage<ChatMessage[]>('gaia_messages', []);
    const [isProcessing, setIsProcessing] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    // State for animations
    const [animatingMessageIndex, setAnimatingMessageIndex] = useState<number | null>(null);
    const [userScrolled, setUserScrolled] = useState(false); // Track user scroll interaction
    const [isSpeaking, setIsSpeaking] = useState(false); // Local state for TypewriterText speaking animation

    // Scroll ref for auto-scroll
    const scrollRef = useRef<HTMLDivElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null); // Ref for auto-scrolling to the end

    // Live API via Context
    const {
        connect,
        disconnect,
        connected: liveConnected,
        error: liveError,
        volume, // Now from context
        isSpeaking: gaiaIsSpeaking // Renamed to avoid conflict with local state
    } = useGaiaMechanism();

    // Ensure connection is maintained or started if missing (fallback)
    useEffect(() => {
        if (!liveConnected) {
            connect().catch(e => console.error("Auto-reconnect failed:", e));
        }
        // No disconnect on unmount here - relying on global context stability
    }, []);

    // Scroll handling to detect user interruption
    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
        // If user is not at the bottom (with tolerance), they are scrolling manually
        const isAtBottom = scrollHeight - scrollTop - clientHeight < 100;
        setUserScrolled(!isAtBottom);
    };

    // Auto-scroll logic with MutationObserver to catch Typewriter line-breaks
    useEffect(() => {
        const container = scrollRef.current;
        if (!container) return;

        const observer = new MutationObserver(() => {
            if (!userScrolled) {
                container.scrollTo({
                    top: container.scrollHeight,
                    behavior: 'smooth'
                });
            }
        });

        // Observe child changes (text updates, new nodes)
        observer.observe(container, {
            childList: true,
            subtree: true,
            characterData: true
        });

        return () => observer.disconnect();
    }, [userScrolled]); // Re-attach if userScrolled changes, or just depend on the ref ref logic

    // Auto-scroll to bottom
    useEffect(() => {
        if (!userScrolled && messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, userScrolled]);

    // Handle text send OR voice toggle
    const handlePrimaryAction = async (msgText?: string) => {
        const textToSend = msgText || inputText;

        if (textToSend.trim()) {
            // Text mode: send message
            const userMsg: ChatMessage = { role: 'user', text: textToSend, timestamp: new Date() };
            setMessages(prev => [...prev, userMsg]);
            setInputText('');
            setIsProcessing(true);
            setIsSpeaking(true); // Start speaking animation for new message

            try {
                let location: any = null;
                try {
                    const pos: any = await new Promise((resolve, reject) => {
                        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
                    });
                    location = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
                } catch { /* ignore */ }

                const response = await generateTextContent(userMsg.text, location, undefined, messages);
                const gaiaMsg: ChatMessage = {
                    role: 'model',
                    text: response.text,
                    groundingChunks: response.groundingChunks,
                    timestamp: new Date(),
                    isNew: true
                };
                setMessages(prev => [...prev, gaiaMsg]);
                setAnimatingMessageIndex(messages.length + 1); // Index of new message
            } catch (error) {
                console.error(error);
                const errorMsg: ChatMessage = { role: 'model', text: "I cannot reach the network currently. The winds are interfering.", timestamp: new Date(), isNew: true };
                setMessages(prev => [...prev, errorMsg]);
            } finally {
                setIsProcessing(false);
            }
        } else {
            // Voice mode: toggle connection
            setInputText(''); // Clear input to ensure UI reflects voice mode
            if (liveConnected) {
                disconnect();
            } else {
                await connect();
            }
        }
    };

    const handleStarterClick = (starter: string) => {
        // Immediate send
        handlePrimaryAction(starter);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async () => {
            const base64 = (reader.result as string).split(',')[1];
            const userMsg: ChatMessage = { role: 'user', text: "What do you see in this image?", image: URL.createObjectURL(file), timestamp: new Date() };
            setMessages(prev => [...prev, userMsg]);
            setIsProcessing(true);
            setIsSpeaking(true); // Start speaking animation for new message

            try {
                const response = await generateTextContent("What is in this image? Provide a poetic interpretation.", null, {
                    inlineData: { data: base64, mimeType: file.type }
                }, messages);
                const gaiaMsg: ChatMessage = { role: 'model', text: response.text, timestamp: new Date(), isNew: true };
                setMessages(prev => [...prev, gaiaMsg]);
            } catch (err) {
                console.error(err);
            } finally {
                setIsProcessing(false);
            }
        };
        reader.readAsDataURL(file);
    };

    // Animation Variants
    const containerVariants: Variants = {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.5 } }
    };
    const itemVariants: Variants = {
        hidden: { opacity: 0, y: -20 },
        visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 50, damping: 20 } }
    };

    // Get the latest GAIA message for teleprompter display
    const latestGaiaMessage = [...messages].reverse().find(m => m.role === 'model');

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.0 }}
            className="relative w-full h-screen overflow-hidden bg-[#050505]"
        >
            {/* Deep Space Background */}
            <StarField speed={liveConnected ? 3.0 : 0.5} color={liveConnected ? '#309F92' : '#ffffff'} />

            {/* 3D Background - AI Presence (Orb) */}
            <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1.0, opacity: 0.9 }}
                transition={{ duration: 2.0, ease: "easeOut" }}
                className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none"
            >
                <div className="w-[95vmin] h-[95vmin] max-w-[800px] max-h-[800px]">
                    <OGLOrb
                        hue={100}
                        hoverIntensity={0.13}
                        forceHoverState={true}
                        rotateOnHover={true}
                        audioLevel={Math.pow(volume, 2) * 5.0}
                    />
                </div>
            </motion.div>

            {/* Header - Simplified */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="absolute top-0 left-0 right-0 z-50 p-6 flex justify-between items-start pointer-events-none"
            >
                <motion.div variants={itemVariants} className="pointer-events-auto">
                    <h1 className="text-3xl font-serif tracking-widest text-white/90">
                        <DecryptedText text="GAIA" animateOn="hover" speed={80} />
                    </h1>
                    <div className="flex items-center gap-2 mt-1 opacity-60">
                        <div className="relative flex items-center justify-center w-3 h-3">
                            <span className={`relative inline-flex rounded-full h-2 w-2 ${liveConnected ? 'bg-[#309F92]' : 'bg-red-500'}`}></span>
                        </div>
                        <span className="text-[10px] uppercase tracking-[0.2em]">
                            {liveConnected ? 'Live Connection' : 'Offline'}
                        </span>
                    </div>
                </motion.div>
                <motion.div variants={itemVariants} className="pointer-events-auto">
                    <motion.button
                        whileHover={{ scale: 1.1, rotate: 90 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => setShowSettings(!showSettings)}
                        className="p-2.5 rounded-full border border-white/10 bg-black/20 text-white/60 hover:text-white hover:bg-white/10 backdrop-blur-md transition-colors"
                    >
                        <Settings size={18} />
                    </motion.button>
                </motion.div>
            </motion.div>

            {/* --- TELEPROMPTER AREA (Inside Orb) --- */}
            {/* Constrained to Orb Radius (~95vmin diameter -> ~45vmin text container for safety) */}
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none">
                <div
                    className="w-[clamp(280px,45vmin,600px)] h-[clamp(280px,45vmin,600px)] pointer-events-auto"
                    style={{
                        // Circular mask for text
                        clipPath: 'circle(48% at center)',
                        WebkitClipPath: 'circle(48% at center)',
                    }}
                >
                    <div
                        className="w-full h-full overflow-y-auto no-scrollbar px-12 py-20 space-y-4 flex flex-col items-center"
                        ref={scrollRef}
                        onScroll={(e) => {
                            const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
                            const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
                            setUserScrolled(!isAtBottom);
                        }}
                    >
                        <AnimatePresence mode="popLayout">
                            {messages.map((msg, idx) => (
                                <motion.div
                                    key={idx}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={`text-center max-w-[80%] font-serif tracking-in-expand ${msg.role === 'model'
                                            ? `text-lg md:text-xl text-[#309F92] leading-relaxed italic ${isSpeaking && idx === messages.length - 1 ? 'drop-shadow-[0_0_10px_rgba(48,159,146,0.6)]' : ''}`
                                            : 'text-sm md:text-base text-white/80 font-sans tracking-wide bg-white/5 px-4 py-2 rounded-2xl rounded-tr-sm relative after:content-[\'\'] after:absolute after:right-[-6px] after:top-3 after:border-l-[6px] after:border-l-white/5 after:border-y-[4px] after:border-y-transparent'
                                        }`}
                                >
                                    {msg.role === 'model' ? (
                                        <TypewriterText
                                            text={msg.text}
                                            onComplete={() => {
                                                if (idx === messages.length - 1) setIsSpeaking(false);
                                            }}
                                        />
                                    ) : (
                                        msg.text
                                    )}
                                </motion.div>
                            ))}
                        </AnimatePresence>
                        <div ref={messagesEndRef} />
                    </div>
                </div>
            </div>

            {/* --- UNIFIED INPUT BAR --- */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="absolute bottom-0 left-0 right-0 p-6 z-50 pointer-events-auto bg-gradient-to-t from-black via-black/80 to-transparent"
            >
                <div className="max-w-xl mx-auto relative group">
                    <div className="absolute inset-0 bg-[#309F92]/10 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                    <div className="relative flex items-center bg-white/5 border border-white/10 rounded-full p-2 backdrop-blur-xl hover:bg-white/10 hover:border-white/20 transition-all focus-within:border-[#309F92]/50 focus-within:bg-black/60 shadow-2xl">
                        <label className="p-3 rounded-full hover:bg-white/10 cursor-pointer text-white/40 hover:text-[#309F92] transition-colors">
                            <Camera size={20} strokeWidth={1.5} />
                            <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                        </label>
                        <label className="p-3 rounded-full hover:bg-white/10 cursor-pointer text-white/40 hover:text-[#309F92] transition-colors" title="Add Location">
                            <MapPin size={20} strokeWidth={1.5} />
                        </label>
                        <input
                            type="text"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handlePrimaryAction()}
                            placeholder="Ask Gaia..."
                            className="flex-1 bg-transparent border-none outline-none text-white px-4 placeholder-white/30 font-light"
                        />

                        {/* MERGED BUTTON: Mic (voice) OR Send (text) */}
                        <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => handlePrimaryAction()}
                            className={`p-3 rounded-full transition-all duration-300 ${inputText.trim()
                                ? 'bg-[#309F92] text-black shadow-[0_0_20px_rgba(48,159,146,0.5)]'
                                : liveConnected
                                    ? 'bg-[#309F92]/20 text-[#309F92] border border-[#309F92]'
                                    : 'bg-white/5 text-white/40 hover:text-[#309F92]'
                                }`}
                            style={!inputText.trim() && liveConnected ? {
                                boxShadow: `0 0 ${20 + volume * 100}px ${THEME.primary}40`,
                                transform: `scale(${1 + Math.min(volume, 0.3)})`
                            } : {}}
                        >
                            {inputText.trim() ? <Send size={18} /> : <VoiceIcon />}
                        </motion.button>
                    </div>
                </div>
            </motion.div>

            {/* Error Display */}
            {liveError && (
                <div className="absolute top-24 left-1/2 -translate-x-1/2 z-50 bg-red-900/80 border border-red-500/30 p-3 rounded-xl backdrop-blur-md text-red-200 text-sm text-center max-w-sm">
                    <p>{liveError}</p>
                    <button onClick={() => connect()} className="mt-2 text-xs underline">Retry</button>
                </div>
            )}

            {/* Settings Modal */}
            <AnimatePresence>
                {showSettings && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
                        onClick={() => setShowSettings(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            className="bg-[#111] border border-white/10 p-6 rounded-2xl w-full max-w-sm shadow-2xl"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-xl font-serif text-white tracking-widest">SETTINGS</h2>
                                <button onClick={() => setShowSettings(false)} className="text-white/50 hover:text-white">
                                    <X size={24} />
                                </button>
                            </div>
                            <div className="space-y-6">
                                <div>
                                    <label className="text-xs uppercase tracking-widest text-[#309F92] mb-2 block">Connection</label>
                                    <button
                                        onClick={() => {
                                            disconnect();
                                            console.log("Refreshing connection...");
                                            setTimeout(() => connect(), 500);
                                            setShowSettings(false);
                                        }}
                                        className="w-full py-3 px-4 bg-white/5 border border-white/10 text-white/80 rounded-lg hover:bg-white/10 transition-colors text-xs uppercase tracking-widest flex items-center justify-center gap-2 mb-2"
                                    >
                                        <AudioWaveform size={14} /> Refresh Connection
                                    </button>
                                </div>
                                <div>
                                    <label className="text-xs uppercase tracking-widest text-[#309F92] mb-2 block">Memory</label>
                                    <p className="text-xs text-white/50 mb-3 leading-relaxed">
                                        GAIA remembers your conversations. Clear memory to start fresh.
                                    </p>
                                    <button
                                        onClick={() => {
                                            if (window.confirm("Are you sure you want to clear GAIA's memory?")) {
                                                setMessages([]);
                                                setShowSettings(false);
                                            }
                                        }}
                                        className="w-full py-3 px-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors text-xs uppercase tracking-widest flex items-center justify-center gap-2"
                                    >
                                        <Sparkles size={14} /> Clear Memory
                                    </button>
                                </div>
                                <div className="pt-4 border-t border-white/5">
                                    <p className="text-[10px] text-white/30 text-center">
                                        GAIA Voice v1.1.0 <br />
                                        NeoTerra GaiaNet
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}
