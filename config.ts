// This file centralizes configuration, particularly API key access.
// Modern frontend build tools like Vite expose environment variables to the client
// via `import.meta.env` and require a specific prefix (e.g., VITE_).
// `process.env` is a Node.js construct and often doesn't work directly in the browser.
// This approach checks for the Vite-standard variable first, making it compatible with
// services like Vercel, and falls back to `process.env` for other environments.

// In your Vercel project settings, you MUST name your environment variable: VITE_API_KEY

export const API_KEY = (import.meta as any).env?.VITE_API_KEY || process.env.API_KEY;

if (!API_KEY) {
    console.error("Gemini API key is not set. Please create an environment variable named VITE_API_KEY in your deployment service (e.g., Vercel) or in a local .env file.");
}
