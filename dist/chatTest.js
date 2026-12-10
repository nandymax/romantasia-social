"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const memoryEngine_1 = require("./memoryEngine");
const chatService_1 = require("./chatService");
const stateStore_1 = require("./stateStore");
const momentMediaService_1 = require("./momentMediaService");
const factExtractor_1 = require("./factExtractor");
async function run() {
    const store = new stateStore_1.StateStore();
    const engine = new memoryEngine_1.MemoryEngine({
        characterId: "rhysand",
        userName: "Fernanda",
    });
    const savedState = store.load("rhysand", "Fernanda");
    if (savedState) {
        engine.loadState(savedState);
        console.log(`Estado carregado: Nível ${savedState.friendshipLevel}/5 (${savedState.friendshipPoints} pts)\n`);
    }
    else {
        engine.addFact("Gosta de romantasia e de histórias com noites estreladas.");
        console.log("Novo estado iniciado para Rhysand.\n");
    }
    const chat = new chatService_1.ChatService();
    const turnMessage = "Eu adoro noites chuvosas com café e fantasia sombria. Voltei para continuar nossa conversa sobre Velaris.";
    const extractor = new factExtractor_1.FactExtractor();
    const extractedFacts = extractor.extractAndSave(engine, turnMessage);
    if (extractedFacts.length > 0) {
        console.log("Novos factos guardados:", extractedFacts);
    }
    const turn = await chat.sendMessage({
        engine,
        userMessage: "Voltei para continuar nossa conversa sobre Velaris. O que você estava fazendo agora?",
        period: "night",
        pointsEarned: 15,
    });
    const mediaService = new momentMediaService_1.MomentMediaService();
    const momentMedia = mediaService.buildPayload("rhysand", turn.momentResult);
    console.log("Momento (mídia):", momentMedia);
    store.save(engine.getState());
    console.log("Canal/Momento:", turn.momentResult.deliveryChannel, "-", turn.momentResult.moment.scene);
    console.log("Rhysand:", turn.reply);
    console.log("Amizade atualizada:", `${turn.friendshipLevel}/5 (${turn.friendshipPoints} pts)`);
}
run().catch((err) => {
    console.error("Falha ao executar chatTest:", err);
    process.exit(1);
});
