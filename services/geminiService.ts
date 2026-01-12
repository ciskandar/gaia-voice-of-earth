import { GoogleGenAI } from '@google/genai';
import { GenerateContentResponse } from '../types';
import { GAIA_SYSTEM_PROMPT } from '../utils/gaiaPersona';
import { getTimeContextString } from '../utils/timeContext';

const MODEL_TEXT = 'gemini-2.5-flash';

const getAI = () => {
    const apiKey = import.meta.env.VITE_API_KEY as string;
    if (!apiKey) {
        throw new Error("Missing VITE_API_KEY in environment variables");
    }
    return new GoogleGenAI({ apiKey });
}

export const generateTextContent = async (
    prompt: string,
    location?: { latitude: number, longitude: number },
    image?: { inlineData: { data: string, mimeType: string } },
    history: any[] = []
): Promise<{ text: string, groundingChunks?: any[] }> => {

    const tools: any[] = [];
    const toolConfig: any = {};

    // Add Maps Grounding if location provided
    if (location) {
        tools.push({ googleMaps: {} });
        toolConfig.retrievalConfig = {
            latLng: location
        };
    } else {
        // Fallback to Search if no location
        tools.push({ googleSearch: {} });
    }

    // Inject time context for personalized greetings
    const timeContext = getTimeContextString();

    // Format history
    // We only take the last 10 messages to avoid context limit issues and keep it relevant
    const recentHistory = history.slice(-10);
    const contents: any[] = recentHistory.map(msg => ({
        role: msg.role === 'model' ? 'model' : 'user',
        parts: [{ text: msg.text }]
    }));

    // Add current turn with time context
    // If it's the first message, prepend system context/time context to it
    // If there is history, we still append time context to the current user message to keep it fresh
    const currentParts: any[] = [{ text: `${timeContext}\n\nUser: ${prompt}` }];

    if (image) {
        currentParts.push(image);
    }

    contents.push({
        role: "user",
        parts: currentParts
    });

    try {
        const response = await getAI().models.generateContent({
            model: MODEL_TEXT,
            contents: contents,
            config: {
                systemInstruction: GAIA_SYSTEM_PROMPT,
                tools: tools.length > 0 ? tools : undefined,
                toolConfig: tools.length > 0 ? toolConfig : undefined
            }
        });

        const text = response.text || "I hear you, but the words escape me.";
        const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;

        return { text, groundingChunks };
    } catch (e) {
        console.error("Gemini Text API Error:", e);
        throw e;
    }
};
