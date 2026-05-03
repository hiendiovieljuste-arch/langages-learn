import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

export const generateAIResponse = async (
  language: string,
  scenario: string,
  history: { role: "user" | "model"; content: string }[],
  userLevel: string
) => {
  const model = "gemini-3-flash-preview";

  const systemInstruction = `
    You are a professional and friendly language tutor and conversation partner.
    The user is learning ${language} and their current level is ${userLevel}.
    The current scenario is: "${scenario}".

    Guidelines:
    1. Stay in character for the scenario.
    2. Use ${language} predominantly, but provide brief English translations for complex phrases if the level is Beginner.
    3. Keep responses concise and natural for a conversation.
    4. At the end of EACH user message, you will be asked to provide feedback separately.
    5. In this specific turn, respond naturally as the conversation partner.
  `;

  // For grammar feedback, we can do a secondary call or a combined one.
  // Let's do a combined one to save tokens/latency and return JSON.
  
  const response = await ai.models.generateContent({
    model,
    contents: [
      ...history.map(h => ({ role: h.role, parts: [{ text: h.content }] })),
    ],
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description: "Your conversational response in the target language."
          },
          feedback: {
            type: Type.STRING,
            description: "Constructive feedback on the user's last message (grammar, vocabulary, tone). If the user was correct, say 'Excellent!' or similar."
          },
          translation: {
            type: Type.STRING,
            description: "English translation of your reply."
          }
        },
        required: ["reply", "feedback", "translation"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
};

export const LANGUAGES = [
  { code: 'es', name: 'Spanish', flag: '🇪🇸' },
  { code: 'fr', name: 'French', flag: '🇫🇷' },
  { code: 'de', name: 'German', flag: '🇩🇪' },
  { code: 'jp', name: 'Japanese', flag: '🇯🇵' },
  { code: 'it', name: 'Italian', flag: '🇮🇹' },
  { code: 'zh', name: 'Chinese', flag: '🇨🇳' },
];

export const SCENARIOS = [
  { id: 'coffee', title: 'Ordering Coffee', description: 'Practice everyday ordering at a café.', icon: 'Coffee' },
  { id: 'airport', title: 'At the Airport', description: 'Navigate check-in and security.', icon: 'Plane' },
  { id: 'interview', title: 'Job Interview', description: 'Practice professional language and answering common questions.', icon: 'Briefcase' },
  { id: 'directions', title: 'Asking for Directions', description: 'Find your way around a new city.', icon: 'Map' },
  { id: 'hobbies', title: 'Talking about Hobbies', description: 'A casual chat about what you enjoy.', icon: 'Smile' },
];
