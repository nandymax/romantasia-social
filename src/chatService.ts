import { ChatTurn, MemoryEngine, TimePeriod } from "./memoryEngine";
import { DeliveryChannel, MomentSelector, SelectedMomentResult } from "./momentSelector";

export interface ChatServiceOptions {
  apiKey?: string;
  model?: string;
}

export interface SendMessageResult {
  reply: string;
  momentResult: SelectedMomentResult;
  friendshipLevel: 1 | 2 | 3 | 4 | 5;
  friendshipPoints: number;
}

export class ChatService {
  private apiKey: string;
  private model: string;
  private selector: MomentSelector;

  constructor(options: ChatServiceOptions = {}) {
    this.apiKey = options.apiKey ?? process.env.GEMINI_API_KEY ?? "";
    this.model = options.model ?? "gemini-3.5-flash-lite";    this.selector = new MomentSelector();

    if (!this.apiKey) {
      throw new Error(
        "Chave de API não encontrada. Define a variável de ambiente GEMINI_API_KEY antes de enviar mensagens."
      );
    }
  }

  private mapHistoryToContents(recentMessages: ChatTurn[], currentUserMessage: string) {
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

  public async sendMessage(params: {
    engine: MemoryEngine;
    userMessage: string;
    period?: TimePeriod;
    preferredChannel?: DeliveryChannel;
    lastScene?: string;
    pointsEarned?: number;
  }): Promise<SendMessageResult> {
    const {
      engine,
      userMessage,
      period,
      preferredChannel,
      lastScene,
      pointsEarned = 10,
    } = params;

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

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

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

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const replyText =
      data.candidates?.[0]?.content?.parts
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