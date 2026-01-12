import { useState, useRef, useCallback } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { float32ToInt16, base64ToArrayBuffer, arrayBufferToBase64 } from '../utils/audio';
import { GAIA_SYSTEM_PROMPT } from '../utils/gaiaPersona';

// Correct model name for Live API (as of SDK docs)
const MODEL = 'gemini-live-2.5-flash-preview';

interface UseGeminiLiveProps {
    onAudioData?: (data: Uint8Array) => void;
    onVolume?: (volume: number) => void;
}

export const useGeminiLive = ({ onAudioData, onVolume }: UseGeminiLiveProps) => {
    const [connected, setConnected] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const clientRef = useRef<GoogleGenAI | null>(null);
    const sessionRef = useRef<any>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const inputContextRef = useRef<AudioContext | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    const nextStartTimeRef = useRef<number>(0);

    const connect = useCallback(async () => {
        try {
            setError(null);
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
            console.log('[GAIA Live] Requesting microphone...');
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
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            inputSourceRef.current = inputSource;
            processorRef.current = processor;

            console.log('[GAIA Live] Connecting to Gemini Live API...');

            // Connect to Live API
            const session = await client.live.connect({
                model: MODEL,
                config: {
                    responseModalities: [Modality.AUDIO],
                    systemInstruction: { parts: [{ text: GAIA_SYSTEM_PROMPT }] },
                    speechConfig: {
                        voiceConfig: {
                            prebuiltVoiceConfig: {
                                voiceName: 'Aoede' // Feminine, maternal voice
                            }
                        }
                    }
                },
                callbacks: {
                    onopen: () => {
                        console.log('[GAIA Live] Connected!');
                        setConnected(true);
                        setError(null);

                        // Start processing mic audio
                        inputSource.connect(processor);
                        processor.connect(inputCtx.destination);

                        processor.onaudioprocess = (e) => {
                            const inputData = e.inputBuffer.getChannelData(0);

                            // Calculate volume for UI
                            let sum = 0;
                            for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
                            const rms = Math.sqrt(sum / inputData.length);
                            if (onVolume) onVolume(rms * 5);

                            // Convert to PCM 16 (Int16)
                            const pcm16 = float32ToInt16(inputData);
                            const base64 = arrayBufferToBase64(pcm16.buffer as ArrayBuffer);

                            // Send audio to Gemini
                            if (sessionRef.current) {
                                sessionRef.current.sendRealtimeInput({
                                    media: {
                                        mimeType: 'audio/pcm;rate=16000',
                                        data: base64
                                    }
                                });
                            }
                        };
                    },
                    onmessage: (msg: any) => {
                        // Handle Audio Output from Model
                        const serverContent = msg.serverContent;
                        if (serverContent?.modelTurn?.parts) {
                            for (const part of serverContent.modelTurn.parts) {
                                if (part.inlineData?.data) {
                                    const base64 = part.inlineData.data;
                                    const arrayBuffer = base64ToArrayBuffer(base64) as ArrayBuffer;

                                    // Convert Int16 PCM to Float32
                                    const float32Data = new Float32Array(arrayBuffer.byteLength / 2);
                                    const dataView = new DataView(arrayBuffer);
                                    for (let i = 0; i < float32Data.length; i++) {
                                        float32Data[i] = dataView.getInt16(i * 2, true) / 32768.0;
                                    }

                                    // Create and play AudioBuffer
                                    const buffer = outputCtx.createBuffer(1, float32Data.length, 24000);
                                    buffer.copyToChannel(float32Data, 0);

                                    const source = outputCtx.createBufferSource();
                                    source.buffer = buffer;
                                    source.connect(outputCtx.destination);

                                    const now = outputCtx.currentTime;
                                    const startTime = Math.max(now, nextStartTimeRef.current);
                                    source.start(startTime);
                                    nextStartTimeRef.current = startTime + buffer.duration;

                                    setIsSpeaking(true);
                                    source.onended = () => {
                                        if (outputCtx.currentTime >= nextStartTimeRef.current - 0.1) {
                                            setIsSpeaking(false);
                                        }
                                    };
                                }
                            }
                        }

                        if (serverContent?.turnComplete) {
                            setIsSpeaking(false);
                        }
                    },
                    onclose: (e: CloseEvent) => {
                        console.log('[GAIA Live] Connection closed:', e.reason);
                        setConnected(false);
                        setIsSpeaking(false);
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('[GAIA Live] Error:', e);
                        setError(e.message || 'Connection Error');
                        setConnected(false);
                    }
                }
            });

            sessionRef.current = session;
            console.log('[GAIA Live] Session established');

        } catch (e: any) {
            console.error('[GAIA Live] Connection failed:', e);
            setError(e.message || 'Failed to connect');
            setConnected(false);
        }
    }, [onVolume]);

    const disconnect = useCallback(() => {
        console.log('[GAIA Live] Disconnecting...');

        // Close session
        if (sessionRef.current?.close) {
            sessionRef.current.close();
        }
        sessionRef.current = null;

        // Stop audio processing
        if (inputSourceRef.current) inputSourceRef.current.disconnect();
        if (processorRef.current) processorRef.current.disconnect();

        // Stop mic stream
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }

        // Close audio contexts
        if (inputContextRef.current) {
            inputContextRef.current.close();
            inputContextRef.current = null;
        }
        if (audioContextRef.current) {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }

        setConnected(false);
        setIsSpeaking(false);
        setError(null);
    }, []);

    return { connect, disconnect, connected, isSpeaking, error };
};
