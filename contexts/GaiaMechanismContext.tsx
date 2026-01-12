import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { float32ToInt16, base64ToArrayBuffer, arrayBufferToBase64 } from '../utils/audio';
import { GAIA_SYSTEM_PROMPT } from '../utils/gaiaPersona';

// Correct model name for Live API
const MODEL = 'gemini-live-2.5-flash-preview';

interface GaiaMechanismContextType {
    connect: () => Promise<void>;
    disconnect: () => void;
    connected: boolean;
    isSpeaking: boolean;
    error: string | null;
    volume: number;
}

const GaiaMechanismContext = createContext<GaiaMechanismContextType | undefined>(undefined);

export const useGaiaMechanism = () => {
    const context = useContext(GaiaMechanismContext);
    if (!context) {
        throw new Error('useGaiaMechanism must be used within a GaiaMechanismProvider');
    }
    return context;
};

export const GaiaMechanismProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [connected, setConnected] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [volume, setVolume] = useState(0);

    const clientRef = useRef<GoogleGenAI | null>(null);
    const sessionRef = useRef<any>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const inputContextRef = useRef<AudioContext | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    const nextStartTimeRef = useRef<number>(0);
    const isMountedRef = useRef(true);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            // Eject/cleanup on unmount if needed, but context is usually top-level
        };
    }, []);

    const disconnect = useCallback(() => {
        console.log('[GAIA Live] Disconnecting...');

        // 1. Close Session First
        if (sessionRef.current?.close) {
            try { sessionRef.current.close(); } catch (e) { console.warn('Error closing session:', e); }
        }
        sessionRef.current = null;

        // 2. Stop Audio Processing / Disconnect Nodes
        if (inputSourceRef.current) {
            try { inputSourceRef.current.disconnect(); } catch (e) { /* ignore */ }
            inputSourceRef.current = null;
        }
        if (processorRef.current) {
            try { processorRef.current.disconnect(); } catch (e) { /* ignore */ }
            processorRef.current = null;
        }

        // 3. Stop Mic Stream
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }

        // 4. Close Contexts safely
        if (inputContextRef.current && inputContextRef.current.state !== 'closed') {
            inputContextRef.current.close().catch(e => console.warn('Error closing input context:', e));
        }
        inputContextRef.current = null;

        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close().catch(e => console.warn('Error closing output context:', e));
        }
        audioContextRef.current = null;

        // Reset State
        if (isMountedRef.current) {
            setConnected(false);
            setIsSpeaking(false);
            setError(null);
            setVolume(0);
        }
    }, []);

    const connect = useCallback(async () => {
        // Prevent multiple connections
        if (connected || sessionRef.current) return;

        try {
            if (isMountedRef.current) setError(null);
            console.log('[GAIA Live] Starting connection...');

            const apiKey = import.meta.env.VITE_API_KEY as string;
            if (!apiKey) {
                throw new Error('Missing VITE_API_KEY in environment');
            }

            const client = new GoogleGenAI({ apiKey });
            clientRef.current = client;

            // Audio Context for Output (24kHz from model)
            const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            audioContextRef.current = outputCtx;

            // Audio Context for Input (16kHz to model)
            const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            inputContextRef.current = inputCtx;

            // Request microphone
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: 16000,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true
                }
            });
            streamRef.current = stream;

            const inputSource = inputCtx.createMediaStreamSource(stream);
            // Use deprecated ScriptProcessor for simplicity in this demo environment, 
            // but wrapped in try/catch for safety during teardown
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            inputSourceRef.current = inputSource;
            processorRef.current = processor;

            // Connect to Live API
            const session = await client.live.connect({
                model: MODEL,
                config: {
                    responseModalities: [Modality.AUDIO],
                    systemInstruction: { parts: [{ text: GAIA_SYSTEM_PROMPT }] },
                    speechConfig: {
                        voiceConfig: {
                            prebuiltVoiceConfig: {
                                voiceName: 'Aoede'
                            }
                        }
                    }
                },
                callbacks: {
                    onopen: () => {
                        if (!isMountedRef.current) return;
                        console.log('[GAIA Live] Connected!');
                        setConnected(true);
                        setError(null);

                        // Start processing mic audio only AFTER connection opens
                        if (inputContextRef.current?.state !== 'closed') {
                            inputSource.connect(processor);
                            processor.connect(inputCtx.destination);
                        }

                        processor.onaudioprocess = (e) => {
                            if (!isMountedRef.current || inputContextRef.current?.state === 'closed') return;

                            const inputData = e.inputBuffer.getChannelData(0);

                            // Calculate volume
                            let sum = 0;
                            for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
                            const rms = Math.sqrt(sum / inputData.length);
                            setVolume(rms * 5); // Amplify for UI

                            // PCM 16 Conversion
                            const pcm16 = float32ToInt16(inputData);
                            const base64 = arrayBufferToBase64(pcm16.buffer as ArrayBuffer);

                            if (sessionRef.current) {
                                try {
                                    sessionRef.current.sendRealtimeInput({
                                        media: {
                                            mimeType: 'audio/pcm;rate=16000',
                                            data: base64
                                        }
                                    });
                                } catch (err) {
                                    // Session might be closed
                                    console.warn('Failed to send audio data:', err);
                                }
                            }
                        };
                    },
                    onmessage: (msg: any) => {
                        if (!isMountedRef.current) return;
                        const serverContent = msg.serverContent;

                        // Handle Audio Output
                        if (serverContent?.modelTurn?.parts) {
                            for (const part of serverContent.modelTurn.parts) {
                                if (part.inlineData?.data) {
                                    const base64 = part.inlineData.data;
                                    const arrayBuffer = base64ToArrayBuffer(base64) as ArrayBuffer;
                                    const float32Data = new Float32Array(arrayBuffer.byteLength / 2);
                                    const dataView = new DataView(arrayBuffer);

                                    for (let i = 0; i < float32Data.length; i++) {
                                        float32Data[i] = dataView.getInt16(i * 2, true) / 32768.0;
                                    }

                                    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
                                        const buffer = audioContextRef.current.createBuffer(1, float32Data.length, 24000);
                                        buffer.copyToChannel(float32Data, 0);

                                        const source = audioContextRef.current.createBufferSource();
                                        source.buffer = buffer;
                                        source.connect(audioContextRef.current.destination);

                                        const now = audioContextRef.current.currentTime;
                                        const startTime = Math.max(now, nextStartTimeRef.current);
                                        source.start(startTime);
                                        nextStartTimeRef.current = startTime + buffer.duration;

                                        setIsSpeaking(true);
                                        source.onended = () => {
                                            if (audioContextRef.current && audioContextRef.current.currentTime >= nextStartTimeRef.current - 0.1) {
                                                setIsSpeaking(false);
                                            }
                                        };
                                    }
                                }
                            }
                        }

                        if (serverContent?.turnComplete) {
                            setIsSpeaking(false);
                        }
                    },
                    onclose: (e: CloseEvent) => {
                        console.log('[GAIA Live] Closed:', e.reason);
                        if (isMountedRef.current) {
                            setConnected(false);
                            setIsSpeaking(false);
                        }
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('[GAIA Live] Error:', e);
                        if (isMountedRef.current) {
                            setError(e.message || 'Connection Error');
                            setConnected(false);
                        }
                    }
                }
            });

            sessionRef.current = session;

        } catch (e: any) {
            console.error('[GAIA Live] Connection failed:', e);
            if (isMountedRef.current) {
                setError(e.message || 'Failed to connect');
                setConnected(false);
            }
            disconnect(); // Ensure cleanup
        }
    }, [connected, disconnect]);

    return (
        <GaiaMechanismContext.Provider value={{ connect, disconnect, connected, isSpeaking, error, volume }}>
            {children}
        </GaiaMechanismContext.Provider>
    );
};
