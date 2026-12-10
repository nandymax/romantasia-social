import http from "http";
import fs from "fs";
import path from "path";
import { MemoryEngine, TimePeriod } from "./memoryEngine";
import { ChatService } from "./chatService";
import { StateStore } from "./stateStore";
import { FactExtractor } from "./factExtractor";
import { MomentMediaService } from "./momentMediaService";
import { buildUnlockedMedia } from "./mediaUnlock";
import { AudioService } from "./audioService";

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.resolve(process.cwd(), "public");

const store = new StateStore();
const chat = new ChatService();
const extractor = new FactExtractor();
const mediaService = new MomentMediaService();
const audioService = new AudioService();

function getEngine(characterId = "rhysand", userName = "Fernanda"): MemoryEngine {
  const engine = new MemoryEngine({ characterId, userName });
  const saved = store.load(characterId, userName);
  if (saved) {
    engine.loadState(saved);
  } else {
    engine.addFact("Gosta de romantasia e de histórias com noites estreladas.");
    store.save(engine.getState());
  }
  return engine;
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function extractMoodFromMoment(momentResult: unknown): string {
  if (!momentResult || typeof momentResult !== "object") return "";
  const record = momentResult as Record<string, unknown>;
  for (const key of ["mood", "tone", "atmosphere"]) {
    const val = record[key];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return "";
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

  try {
    // 1. Estado atual do personagem e da amizade
    if (req.method === "GET" && url.pathname === "/api/state") {
      const engine = getEngine();
      const state = engine.getState();
      const character = engine.getCharacter();
      const charRecord = character as unknown as Record<string, unknown>;
      const title =
        typeof charRecord.title === "string" && charRecord.title.trim()
          ? charRecord.title
          : typeof charRecord.role === "string" && charRecord.role.trim()
            ? charRecord.role
            : "Grão-Senhor da Corte Noturna";

      return sendJson(res, 200, {
        character: {
          id: character.id,
          name: character.name,
          title,
        },
        state,
      });
    }

    // 2. Enviar mensagem no chat
    if (req.method === "POST" && url.pathname === "/api/chat") {
      const body = await readBody(req);
      const message = typeof body.message === "string" ? body.message.trim() : "";
      const period = (body.period as TimePeriod | undefined) ?? "night";

      if (!message) {
        return sendJson(res, 400, { error: "Mensagem vazia." });
      }

      const engine = getEngine();
      const previousPoints = engine.getState().friendshipPoints;
      const extractedFacts = extractor.extractAndSave(engine, message);

      const turn = await chat.sendMessage({
        engine,
        userMessage: message,
        period,
        pointsEarned: 15,
      });

      const currentState = engine.getState();
      const shouldTryAudio = currentState.friendshipPoints >= 60;
      const moodText = extractMoodFromMoment(turn.momentResult);

      const generatedAudioUrl = shouldTryAudio
        ? await audioService.generateVoiceWav(turn.reply, "rhysand", {
            mood: moodText,
            period,
            friendshipPoints: currentState.friendshipPoints,
          })
        : null;

      const momentMedia = buildUnlockedMedia(
        mediaService,
        "rhysand",
        turn.momentResult,
        currentState.friendshipPoints,
        turn.reply,
        previousPoints,
        generatedAudioUrl
      );

      store.save(currentState);

      return sendJson(res, 200, {
        reply: turn.reply,
        moment: momentMedia,
        extractedFacts,
        state: currentState,
      });
    }

    // 3. Reiniciar memória de teste
    if (req.method === "POST" && url.pathname === "/api/reset") {
      const engine = new MemoryEngine({ characterId: "rhysand", userName: "Fernanda" });
      engine.addFact("Gosta de romantasia e de histórias com noites estreladas.");
      const resetState = engine.getState();
      store.save(resetState);
      return sendJson(res, 200, { ok: true, state: resetState });
    }

    // 4. Servir arquivos estáticos de public/
    const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
    const safePath = path.normalize(requestedPath).replace(/^(\.\.[\/\\])+/, "");
    const filePath = path.join(PUBLIC_DIR, safePath);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const mimeTypes: Record<string, string> = {
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".mp4": "video/mp4",
        ".mp3": "audio/mpeg",
        ".wav": "audio/wav",
        ".ogg": "audio/ogg",
      };
      res.writeHead(200, { "Content-Type": mimeTypes[ext] ?? "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Não encontrado.");
  } catch (err) {
    console.error("Erro no servidor:", err);
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : "Erro interno no servidor.",
    });
  }
});

server.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});