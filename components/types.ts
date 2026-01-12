/**
 * Shared types for GAIA Voice components
 */

// Theme colors
export const THEME = {
    primary: '#309F92',
    background: '#050505',
    text: '#ffffff',
} as const;

// App phase states
export type AppPhase = 'IDLE' | 'SYNCING' | 'PRE_TRANSPORT' | 'TRANSPORT' | 'ALIVE';

// StarField component
export interface StarFieldProps {
    count?: number;
    speed?: number;
    depth?: number;
    size?: number;
    color?: string;
}

// DecryptedText component
export interface DecryptedTextProps {
    text: string;
    speed?: number;
    maxIterations?: number;
    sequential?: boolean;
    revealDirection?: 'start' | 'end' | 'center';
    useOriginalCharsOnly?: boolean;
    characters?: string;
    className?: string;
    parentClassName?: string;
    animateOn?: 'view' | 'hover';
}

// TypewriterText component
export interface TypewriterTextProps {
    text: string;
    speed?: number;
    onComplete?: () => void;
    className?: string;
}

// LightPillar component
export interface LightPillarProps {
    topColor?: string;
    bottomColor?: string;
    intensity?: number;
    rotationSpeed?: number;
    interactive?: boolean;
    className?: string;
    glowAmount?: number;
    pillarWidth?: number;
    pillarHeight?: number;
    noiseIntensity?: number;
    mixBlendMode?: React.CSSProperties['mixBlendMode'];
    pillarRotation?: number;
}

// OGLOrb component
export interface OGLOrbProps {
    hue?: number;
    hoverIntensity?: number;
    rotateOnHover?: boolean;
    forceHoverState?: boolean;
    audioLevel?: number;
}

// Hyperspeed component
export interface HyperspeedProps {
    effectOptions?: {
        speedUp?: number;
        distortion?: string;
        [key: string]: any;
    };
}

// TransportSequence component
export interface TransportSequenceProps {
    onComplete: () => void;
}

// LandingPageView component
export interface LandingPageViewProps {
    phase: AppPhase;
    setPhase: (phase: AppPhase) => void;
}

// Message types for chat
export interface ChatMessage {
    role: 'user' | 'model';
    text: string;
    timestamp: Date;
    image?: string;
    groundingChunks?: GroundingChunk[];
    isNew?: boolean;
}

export interface GroundingChunk {
    web?: {
        uri?: string;
        title?: string;
    };
}

// Conversation starters
export const CONVERSATION_STARTERS = [
    "How is the soil today, Mother?",
    "Tell me about the weather...",
    "What should I plant this season?",
    "I'm worried about my crops...",
] as const;
