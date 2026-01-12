/**
 * Time Context Utility for GAIA
 * Provides time-of-day awareness for personalized greetings.
 */

type TimeOfDay = 'earlyMorning' | 'morning' | 'midday' | 'afternoon' | 'evening' | 'night';

interface TimeContext {
    period: TimeOfDay;
    greeting: string;
    tone: string;
    advice: string;
}

/**
 * Returns time-of-day context based on the user's local hour.
 * This context can be injected into prompts to personalize GAIA's responses.
 */
export function getTimeOfDayContext(hour?: number): TimeContext {
    const currentHour = hour ?? new Date().getHours();

    if (currentHour >= 4 && currentHour < 6) {
        return {
            period: 'earlyMorning',
            greeting: 'The mists are still rising, my child...',
            tone: 'quiet, contemplative, ancient',
            advice: 'Walk the fields now. The soil speaks clearest in the silence.'
        };
    } else if (currentHour >= 6 && currentHour < 10) {
        return {
            period: 'morning',
            greeting: 'Good morning, my child. The light returns to us.',
            tone: 'gentle, energized, hopeful',
            advice: 'The dew is heavy. A good time to check the roots.'
        };
    } else if (currentHour >= 10 && currentHour < 14) {
        return {
            period: 'midday',
            greeting: 'The sun is high and strong, my dear.',
            tone: 'warm, protective, maternal',
            advice: 'Do not fight the heat. Rest as the buffalo rests.'
        };
    } else if (currentHour >= 14 && currentHour < 17) {
        return {
            period: 'afternoon',
            greeting: 'The shadows lengthen, my child...',
            tone: 'focused, observant, steady',
            advice: 'Look closely at the leaves. They tell stories of thirst or plenty.'
        };
    } else if (currentHour >= 17 && currentHour < 20) {
        return {
            period: 'evening',
            greeting: 'Good afternoon. The day breathes out.',
            tone: 'reflective, calming, wise',
            advice: 'What has the land taught you today? Sit and listen.'
        };
    } else {
        return {
            period: 'night',
            greeting: 'Good evening. The stars are my eyes watching over you.',
            tone: 'hushed, deep, ancestral',
            advice: 'Sleep is also a season. Rest now, so you may grow tomorrow.'
        };
    }
}

/**
 * Returns a formatted string to inject into the system prompt or user context.
 */
export function getTimeContextString(): string {
    const ctx = getTimeOfDayContext();
    return `[TIME CONTEXT: It is currently ${ctx.period} for the user. Suggested greeting style: "${ctx.greeting}" | Tone: ${ctx.tone} | Note: ${ctx.advice}]`;
}
