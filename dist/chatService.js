"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatService = void 0;
const momentSelector_1 = require("./momentSelector");
class ChatService {
    apiKey;
    model;
    selector;
    constructor(options = {}) {
        this.apiKey = options.apiKey ?? process.env.GEMINI_API_KEY ?? "";
        this.model = options.model ?? "gemini-3.5-flash-lite";
        this.selector = new momentSelector_1.MomentSelector();
        if (!this.apiKey) {
            throw new Error("Chave de API não encontrada. Define a variável de ambiente GEMINI_API_KEY antes de enviar mensagens.");
        }
    }
    mapHistoryToContents(recentMessages, currentUserMessage) {
        const formattedHistory = recentMessages.map((turn) => ({
            role: turn.role === "assistant" ? "model" : "user",
            parts: [{ text: turn.content }],
        }));
        return [
            ...formattedHistory,
            {
                role: "user",
                parts: [{ text: currentUserMessage }],
            },
        ];
    }
    async sendMessage(params) {
        const { engine, userMessage, period, preferredChannel, lastScene, pointsEarned = 10, } = params;
        const state = engine.getState();
        const character = engine.getCharacter();
        const momentResult = this.selector.selectMoment({
            character,
            state,
            period,
            preferredChannel,
            lastScene,
        });
        const systemInstruction = engine.buildSystemPrompt(momentResult.moment);
        const contents = this.mapHistoryToContents(state.recentMessages, userMessage);
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
        const response = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                systemInstruction: {
                    parts: [{ text: systemInstruction }],
                },
                contents,
                generationConfig: {
                    temperature: 0.85,
                    maxOutputTokens: 500,
                },
            }),
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Erro na API do modelo (${response.status}): ${errorText}`);
        }
        const data = (await response.json());
        const replyText = data.candidates?.[0]?.content?.parts
            ?.map((part) => part.text ?? "")
            .join("")
            .trim() || "Hmm... parece que a ligação mental oscilou por um instante.";
        engine.recordInteraction(userMessage, replyText, pointsEarned);
        const updatedState = engine.getState();
        return {
            reply: replyText,
            momentResult,
            friendshipLevel: updatedState.friendshipLevel,
            friendshipPoints: updatedState.friendshipPoints,
        };
    }
}
exports.ChatService = ChatService;
