"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = __importDefault(require("http"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const memoryEngine_1 = require("./memoryEngine");
const chatService_1 = require("./chatService");
const stateStore_1 = require("./stateStore");
const factExtractor_1 = require("./factExtractor");
const momentMediaService_1 = require("./momentMediaService");
const mediaUnlock_1 = require("./mediaUnlock");
const audioService_1 = require("./audioService");
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path_1.default.resolve(process.cwd(), "public");
const store = new stateStore_1.StateStore();
const chat = new chatService_1.ChatService();
const extractor = new factExtractor_1.FactExtractor();
const mediaService = new momentMediaService_1.MomentMediaService();
const audioService = new audioService_1.AudioService();
function getEngine(characterId = "rhysand", userName = "Fernanda") {
    const engine = new memoryEngine_1.MemoryEngine({ characterId, userName });
    const saved = store.load(characterId, userName);
    if (saved) {
        engine.loadState(saved);
    }
    else {
        engine.addFact("Gosta de romantasia e de histórias com noites estreladas.");
        store.save(engine.getState());
    }
    return engine;
}
function sendJson(res, status, payload) {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(payload));
}
function readBody(req) {
    return new Promise((resolve, reject) => {
        let raw = "";
        req.on("data", (chunk) => {
            raw += chunk;
            if (raw.length > 1e6)
                req.destroy();
        });
        req.on("end", () => {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            }
            catch (err) {
                reject(err);
            }
        });
        req.on("error", reject);
    });
}
function extractMoodFromMoment(momentResult) {
    if (!momentResult || typeof momentResult !== "object")
        return "";
    const record = momentResult;
    for (const key of ["mood", "tone", "atmosphere"]) {
        const val = record[key];
        if (typeof val === "string" && val.trim()) {
            return val.trim();
        }
    }
    return "";
}
const server = http_1.default.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
    try {
        // 1. Estado atual do personagem e da amizade
        if (req.method === "GET" && url.pathname === "/api/state") {
            const engine = getEngine();
            const state = engine.getState();
            const character = engine.getCharacter();
            const charRecord = character;
            const title = typeof charRecord.title === "string" && charRecord.title.trim()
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
            const period = body.period ?? "night";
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
            const momentMedia = (0, mediaUnlock_1.buildUnlockedMedia)(mediaService, "rhysand", turn.momentResult, currentState.friendshipPoints, turn.reply, previousPoints, generatedAudioUrl);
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
            const engine = new memoryEngine_1.MemoryEngine({ characterId: "rhysand", userName: "Fernanda" });
            engine.addFact("Gosta de romantasia e de histórias com noites estreladas.");
            const resetState = engine.getState();
            store.save(resetState);
            return sendJson(res, 200, { ok: true, state: resetState });
        }
        // 4. Servir arquivos estáticos de public/
        const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
        const safePath = path_1.default.normalize(requestedPath).replace(/^(\.\.[\/\\])+/, "");
        const filePath = path_1.default.join(PUBLIC_DIR, safePath);
        if (fs_1.default.existsSync(filePath) && fs_1.default.statSync(filePath).isFile()) {
            const ext = path_1.default.extname(filePath).toLowerCase();
            const mimeTypes = {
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
            fs_1.default.createReadStream(filePath).pipe(res);
            return;
        }
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Não encontrado.");
    }
    catch (err) {
        console.error("Erro no servidor:", err);
        sendJson(res, 500, {
            error: err instanceof Error ? err.message : "Erro interno no servidor.",
        });
    }
});
server.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
});
