"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const memoryEngine_1 = require("./memoryEngine");
const momentSelector_1 = require("./momentSelector");
const engine = new memoryEngine_1.MemoryEngine({
    characterId: "rhysand",
    userName: "Fernanda",
});
const selector = new momentSelector_1.MomentSelector();
engine.addFact("Gosta de romantasia e de histórias com noites estreladas.");
engine.recordInteraction("Oi Rhysand, como estão as coisas por aí?", "Calmas demais para quem governa a Corte Noturna... mas sempre há espaço para uma boa conversa.", 10);
// Cenário 1: Amizade nível 1 -> tende a aparecer como momento no feed
const momentLevel1 = selector.selectMoment({
    character: engine.getCharacter(),
    state: engine.getState(),
    period: "night",
});
console.log("=== CENÁRIO 1 (NÍVEL 1) ===");
console.log(momentLevel1);
// Cenário 2: Sobe a amizade para nível 4 -> tende a enviar vídeo direto no chat
engine.setFriendshipLevel(4);
const momentLevel4 = selector.selectMoment({
    character: engine.getCharacter(),
    state: engine.getState(),
    period: "night",
    lastScene: momentLevel1.moment.scene,
});
console.log("\n=== CENÁRIO 2 (NÍVEL 4) ===");
console.log(momentLevel4);
const promptWithMoment = engine.buildSystemPrompt(momentLevel4.moment);
console.log("\n=== TRECHO FINAL DO SYSTEM PROMPT ===");
console.log(promptWithMoment.slice(-450));
