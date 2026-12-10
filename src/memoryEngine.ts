import fs from "fs";
import path from "path";

export type TimePeriod = "morning" | "afternoon" | "night";

export interface DailyMoment {
  period: TimePeriod;
  mood: string;
  scene: string;
  videoUrl?: string;
  caption?: string;
  durationSec?: number;
}

export interface CharacterProfile {
  id: string;
  name: string;
  book: string;
  archetype: string;
  personality: {
    traits: string[];
    voice_style: string;
    friendship_progression: Record<string, string>;
  };
  daily_moments: DailyMoment[];
}

export interface MemoryFact {
  id: string;
  content: string;
  createdAt: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface RelationshipState {
  characterId: string;
  userName: string;
  friendshipPoints: number; // Cada interação soma pontos e pode subir o nível (1 a 5)
  friendshipLevel: 1 | 2 | 3 | 4 | 5;
  facts: MemoryFact[];
  recentMessages: ChatTurn[];
}

export class MemoryEngine {
  private basePrompt: string;
  private character: CharacterProfile;
  private state: RelationshipState;

  constructor(params: {
    characterId: string;
    userName: string;
    promptPath?: string;
    charactersPath?: string;
  }) {
    const resolvedPromptPath =
      params.promptPath ?? path.resolve(process.cwd(), "prompts/rhysand_system.md");
    const resolvedCharactersPath =
      params.charactersPath ?? path.resolve(process.cwd(), "data/characters.json");

    this.basePrompt = fs.readFileSync(resolvedPromptPath, "utf-8");

    const rawCatalog = JSON.parse(fs.readFileSync(resolvedCharactersPath, "utf-8")) as {
      characters: CharacterProfile[];
    };

    const found = rawCatalog.characters.find((c) => c.id === params.characterId);
    if (!found) {
      throw new Error(`Personagem não encontrado no catálogo: ${params.characterId}`);
    }

    this.character = found;
    this.state = {
      characterId: found.id,
      userName: params.userName,
      friendshipPoints: 0,
      friendshipLevel: 1,
      facts: [],
      recentMessages: [],
    };
  }

  public getState(): RelationshipState {
    return this.state;
  }

  public loadState(savedState: RelationshipState): void {
    this.state = savedState;
  }

  public addFact(content: string): void {
    const normalized = content.trim();
    if (!normalized) return;

    const alreadyExists = this.state.facts.some(
      (f) => f.content.toLowerCase() === normalized.toLowerCase()
    );
    if (alreadyExists) return;

    this.state.facts.push({
      id: `fact_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      content: normalized,
      createdAt: new Date().toISOString(),
    });
  }

  public recordInteraction(userMessage: string, assistantReply: string, pointsEarned = 10): void {
    const now = new Date().toISOString();

    this.state.recentMessages.push(
      { role: "user", content: userMessage, timestamp: now },
      { role: "assistant", content: assistantReply, timestamp: now }
    );

    // Mantém apenas as últimas 16 trocas (32 itens) para não inflar o contexto
    if (this.state.recentMessages.length > 32) {
      this.state.recentMessages = this.state.recentMessages.slice(-32);
    }

    this.state.friendshipPoints += pointsEarned;
    this.state.friendshipLevel = this.calculateLevel(this.state.friendshipPoints);
  }

  private calculateLevel(points: number): 1 | 2 | 3 | 4 | 5 {
    if (points >= 160) return 5;
    if (points >= 100) return 4;
    if (points >= 50) return 3;
    if (points >= 20) return 2;
    return 1;
  }

  public getCurrentPeriod(date = new Date()): TimePeriod {
    const hour = date.getHours();
    if (hour >= 5 && hour < 12) return "morning";
    if (hour >= 12 && hour < 18) return "afternoon";
    return "night";
  }

  public pickDailyMoment(period?: TimePeriod): DailyMoment | undefined {
    const targetPeriod = period ?? this.getCurrentPeriod();
    const candidates = this.character.daily_moments.filter((m) => m.period === targetPeriod);
    if (candidates.length === 0) {
      return this.character.daily_moments[0];
    }
    const index = Math.floor(Math.random() * candidates.length);
    return candidates[index];
  }
public getCharacter(): CharacterProfile {
    return this.character;
  }

  public setFriendshipLevel(level: 1 | 2 | 3 | 4 | 5): void {
    this.state.friendshipLevel = level;
  }
  public buildSystemPrompt(activeMoment?: DailyMoment): string {
    const factsBlock =
      this.state.facts.length > 0
        ? this.state.facts.map((f) => `- ${f.content}`).join("\n")
        : "- Ainda registrando os primeiros detalhes sobre a amizade.";

    const momentBlock = activeMoment
      ? `Período: ${activeMoment.period} | Clima: ${activeMoment.mood} | Cena: ${activeMoment.scene}`
      : "Sem cena específica selecionada no momento.";

    return [
      this.basePrompt,
      "",
      "## Contexto Atual da Relação",
      `- Nome da usuária: ${this.state.userName}`,
      `- Nível de amizade atual: ${this.state.friendshipLevel}/5 (Pontos: ${this.state.friendshipPoints})`,
      `- Estilo de voz base: ${this.character.personality.voice_style}`,
      "",
      "## O que você lembra sobre a usuária e a amizade",
      factsBlock,
      "",
      "## Momento de Rotina Atual (para referência sutil se fizer sentido)",
      momentBlock,
    ].join("\n");
  }
}