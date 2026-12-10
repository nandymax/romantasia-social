"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemoryEngine = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
class MemoryEngine {
    basePrompt;
    character;
    state;
    constructor(params) {
        const resolvedPromptPath = params.promptPath ?? path_1.default.resolve(process.cwd(), "prompts/rhysand_system.md");
        const resolvedCharactersPath = params.charactersPath ?? path_1.default.resolve(process.cwd(), "data/characters.json");
        this.basePrompt = fs_1.default.readFileSync(resolvedPromptPath, "utf-8");
        const rawCatalog = JSON.parse(fs_1.default.readFileSync(resolvedCharactersPath, "utf-8"));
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
    getState() {
        return this.state;
    }
    loadState(savedState) {
        this.state = savedState;
    }
    addFact(content) {
        const normalized = content.trim();
        if (!normalized)
            return;
        const alreadyExists = this.state.facts.some((f) => f.content.toLowerCase() === normalized.toLowerCase());
        if (alreadyExists)
            return;
        this.state.facts.push({
            id: `fact_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            content: normalized,
            createdAt: new Date().toISOString(),
        });
    }
    recordInteraction(userMessage, assistantReply, pointsEarned = 10) {
        const now = new Date().toISOString();
        this.state.recentMessages.push({ role: "user", content: userMessage, timestamp: now }, { role: "assistant", content: assistantReply, timestamp: now });
        // Mantém apenas as últimas 16 trocas (32 itens) para não inflar o contexto
        if (this.state.recentMessages.length > 32) {
            this.state.recentMessages = this.state.recentMessages.slice(-32);
        }
        this.state.friendshipPoints += pointsEarned;
        this.state.friendshipLevel = this.calculateLevel(this.state.friendshipPoints);
    }
    calculateLevel(points) {
        if (points >= 160)
            return 5;
        if (points >= 100)
            return 4;
        if (points >= 50)
            return 3;
        if (points >= 20)
            return 2;
        return 1;
    }
    getCurrentPeriod(date = new Date()) {
        const hour = date.getHours();
        if (hour >= 5 && hour < 12)
            return "morning";
        if (hour >= 12 && hour < 18)
            return "afternoon";
        return "night";
    }
    pickDailyMoment(period) {
        const targetPeriod = period ?? this.getCurrentPeriod();
        const candidates = this.character.daily_moments.filter((m) => m.period === targetPeriod);
        if (candidates.length === 0) {
            return this.character.daily_moments[0];
        }
        const index = Math.floor(Math.random() * candidates.length);
        return candidates[index];
    }
    getCharacter() {
        return this.character;
    }
    setFriendshipLevel(level) {
        this.state.friendshipLevel = level;
    }
    buildSystemPrompt(activeMoment) {
        const factsBlock = this.state.facts.length > 0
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
exports.MemoryEngine = MemoryEngine;
