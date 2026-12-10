import { MemoryEngine } from "./memoryEngine";
import { ChatService } from "./chatService";
import { StateStore } from "./stateStore";
import { MomentMediaService } from "./momentMediaService";
import { FactExtractor } from "./factExtractor";

async function run() {
  const store = new StateStore();
  const engine = new MemoryEngine({
    characterId: "rhysand",
    userName: "Fernanda",
  });

  const savedState = store.load("rhysand", "Fernanda");
  if (savedState) {
    engine.loadState(savedState);
    console.log(
      `Estado carregado: Nível ${savedState.friendshipLevel}/5 (${savedState.friendshipPoints} pts)\n`
    );
  } else {
    engine.addFact("Gosta de romantasia e de histórias com noites estreladas.");
    console.log("Novo estado iniciado para Rhysand.\n");
  }

  const chat = new ChatService();

  const turnMessage =
  "Eu adoro noites chuvosas com café e fantasia sombria. Voltei para continuar nossa conversa sobre Velaris.";

  const extractor = new FactExtractor();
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

  const mediaService = new MomentMediaService();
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