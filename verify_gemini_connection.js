import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';

async function testConnection() {
    console.log("Starting Gemini Connection Verification...");

    // 1. Load API Key
    let apiKey = process.env.VITE_API_KEY;
    if (!apiKey) {
        try {
            const envPath = path.resolve('.env');
            if (fs.existsSync(envPath)) {
                const envContent = fs.readFileSync(envPath, 'utf-8');
                const match = envContent.match(/VITE_API_KEY=(.*)/);
                if (match) {
                    apiKey = match[1].trim();
                    // Remove quotes if present
                    if ((apiKey.startsWith('"') && apiKey.endsWith('"')) || (apiKey.startsWith("'") && apiKey.endsWith("'"))) {
                        apiKey = apiKey.slice(1, -1);
                    }
                }
            }
        } catch (e) {
            console.error("Error reading .env:", e);
        }
    }

    if (!apiKey) {
        console.error("❌ FAILURE: VITE_API_KEY not found in environment or .env file.");
        process.exit(1);
    }
    console.log("✅ API Key found (starting with " + apiKey.substring(0, 4) + "...)");

    // 2. Initialize Client
    const client = new GoogleGenAI({ apiKey });

    // 3. Test Standard Model (Sanity Check)
    console.log("\n--- Test 1: Standard Model (gemini-2.0-flash-exp) Generation ---");
    try {
        const model = client.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
        const result = await model.generateContent("Hello, are you online?");
        const response = result.response;
        console.log("✅ Success! Response:", response.text().substring(0, 50) + "...");
    } catch (error) {
        console.error("❌ Test 1 Failed:", error.message);
        if (error.message.includes("404")) {
            console.log("⚠️ Note: gemini-2.0-flash-exp might not be available, trying gemini-1.5-flash...");
            try {
                const modelRetry = client.getGenerativeModel({ model: 'gemini-1.5-flash' });
                const resultRetry = await modelRetry.generateContent("Hello?");
                console.log("✅ Retry Success with gemini-1.5-flash!");
            } catch (retryErr) {
                console.error("❌ Retry Failed:", retryErr.message);
            }
        }
    }

    // 4. Test Project Specific Model
    const TARGET_MODEL = 'gemini-live-2.5-flash-preview'; // From Context
    console.log(`\n--- Test 2: Project Model (${TARGET_MODEL}) Availability ---`);
    // Note: 'gemini-live' models are for the Multimodal Live API (WebSocket). 
    // We can't easily test the WebSocket here without a full setup, 
    // but we can check if we can get the model object or if it throws 'Not Found' immediately on instantiation/config.
    // The SDK doesn't validate model name until a call is made.

    // We will try a simple connect (which might fail if it demands a websocket, but let's see)
    // Actually, 'client.live.connect' is the method used in the context.
    try {
        // Just verify we can instantiate the client with this model config without immediate error
        // Real validation happens on 'connect', which requires a websocket environment (Node supports it, but the SDK setup is complex).
        // Let's try to mimic the context connect just to see if it AUTHENTICATES.

        console.log("Attempting to initiate Live connection (will likely close immediately, checking for Auth errors)...");
        const session = await client.live.connect({
            model: TARGET_MODEL,
            config: { responseModalities: ['AUDIO'] } // Minimal config
        });

        console.log("✅ Live Connection Init Successful (Session object created).");
        session.close();
    } catch (error) {
        console.error(`❌ Connection to ${TARGET_MODEL} Failed:`, error.message);
        console.log("Possible causes: Invalid Model Name, API Key constraints, or Network issues.");

        if (error.message.includes("404") || error.message.includes("not found")) {
            console.log("⚠️ CRITICAL: The model name '" + TARGET_MODEL + "' appears to be invalid or not accessible.");
        }
    }
}

testConnection();
