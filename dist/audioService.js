"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AudioService = void 0;
exports.buildRhysandVoiceProfile = buildRhysandVoiceProfile;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const crypto_1 = __importDefault(require("crypto"));
const genai_1 = require("@google/genai");
const AUDIO_DIR = path_1.default.resolve(process.cwd(), "public", "audio");
function wrapPcmInWav(pcmBuffer, sampleRate = 24000, channels = 1, bitDepth = 16) {
    const byteRate = (sampleRate * channels * bitDepth) / 8;
    const blockAlign = (channels * bitDepth) / 8;
    const dataSize = pcmBuffer.length;
    const header = Buffer.alloc(44);
    header.write("RIFF", 0);
    header.writeUInt32LE(36 + dataSize, 4);
    header.write("WAVE", 8);
    header.write("fmt ", 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(channels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitDepth, 34);
    header.write("data", 36);
    header.writeUInt32LE(dataSize, 40);
    return Buffer.concat([header, pcmBuffer]);
}
function extractInlineAudio(response) {
    const resObj = response;
    const parts = resObj.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
        const inline = part.inlineData;
        if (inline?.data && typeof inline.data === "string") {
            return {
                base64: inline.data,
                mimeType: inline.mimeType || "audio/pcm",
            };
        }
    }
    return null;
}
function buildRhysandVoiceProfile(options = {}) {
    if (options.stylePrompt && options.stylePrompt.trim()) {
        return options.stylePrompt.trim();
    }
    const traits = [
        "voz masculina grave, aveludada e controlada",
        "ritmo calmo, pausado e seguro, sem pressa",
        "tom natural e magnético, evitando exagero teatral",
    ];
    const moodLower = (options.mood || "").toLowerCase();
    if (moodLower.includes("provoc") ||
        moodLower.includes("irônic") ||
        moodLower.includes("ironic") ||
        moodLower.includes("brinc")) {
        traits.push("com leve ironia e confiança descontraída");
    }
    else if (moodLower.includes("intens") ||
        moodLower.includes("protet") ||
        moodLower.includes("profund")) {
        traits.push("com intensidade contida, firmeza e calor");
    }
    else {
        traits.push("com serenidade e presença atenta");
    }
    if (options.period === "night") {
        traits.push("falando em tom noturno, suave e recolhido");
    }
    else if (options.period === "morning") {
        traits.push("com clareza tranquila de início de manhã");
    }
    if (typeof options.friendshipPoints === "number" && options.friendshipPoints >= 60) {
        traits.push("com proximidade íntima e naturalidade de quem já compartilha um laço");
    }
    return traits.join(", ");
}
class AudioService {
    ai;
    model;
    defaultVoiceName;
    constructor(model = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash", defaultVoiceName = process.env.GEMINI_VOICE_NAME || "Charon") {
        this.model = model;
        this.defaultVoiceName = defaultVoiceName;
        this.ai = process.env.GEMINI_API_KEY
            ? new genai_1.GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
            : null;
    }
    async requestAudio(modelName, prompt, voiceName) {
        if (!this.ai)
            return null;
        const config = {
            responseModalities: ["AUDIO"],
        };
        if (voiceName) {
            config.speechConfig = {
                voiceConfig: {
                    prebuiltVoiceConfig: {
                        voiceName,
                    },
                },
            };
        }
        return this.ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config,
        });
    }
    async generateVoiceWav(text, characterId = "rhysand", options = {}) {
        const cleaned = (text || "").replace(/\s+/g, " ").trim();
        if (!cleaned || !this.ai) {
            return null;
        }
        try {
            fs_1.default.mkdirSync(AUDIO_DIR, { recursive: true });
            const styleDirection = buildRhysandVoiceProfile(options);
            const prompt = [
                `Interprete ${characterId} (Grão-Senhor da Corte Noturna) lendo exatamente o texto abaixo em português.`,
                `Direção vocal: ${styleDirection}.`,
                `Não adicione palavras extras nem comentários; apenas fale o texto:`,
                `"${cleaned}"`,
            ].join("\n");
            const chosenVoice = options.voiceName || this.defaultVoiceName;
            const candidateModels = Array.from(new Set([this.model, "gemini-2.5-flash-tts", "gemini-2.5-flash"].filter(Boolean)));
            let inlineAudio = null;
            let lastError = null;
            for (const candidateModel of candidateModels) {
                try {
                    const response = await this.requestAudio(candidateModel, prompt, chosenVoice);
                    inlineAudio = extractInlineAudio(response);
                    if (inlineAudio)
                        break;
                }
                catch (err) {
                    lastError = err;
                    if (chosenVoice) {
                        try {
                            const fallbackResponse = await this.requestAudio(candidateModel, prompt, undefined);
                            inlineAudio = extractInlineAudio(fallbackResponse);
                            if (inlineAudio)
                                break;
                        }
                        catch (fallbackErr) {
                            lastError = fallbackErr;
                        }
                    }
                }
            }
            if (!inlineAudio) {
                if (lastError) {
                    console.error("Falha ao gerar áudio com Gemini após tentativas:", lastError);
                }
                return null;
            }
            const rawBuffer = Buffer.from(inlineAudio.base64, "base64");
            const isWav = inlineAudio.mimeType.toLowerCase().includes("wav");
            const finalBuffer = isWav ? rawBuffer : wrapPcmInWav(rawBuffer, 24000, 1, 16);
            const fileName = `${characterId}-${Date.now()}-${crypto_1.default.randomBytes(3).toString("hex")}.wav`;
            const fullPath = path_1.default.join(AUDIO_DIR, fileName);
            fs_1.default.writeFileSync(fullPath, finalBuffer);
            return `/audio/${fileName}`;
        }
        catch (err) {
            console.error("Falha ao gerar arquivo .wav com Gemini:", err);
            return null;
        }
    }
}
exports.AudioService = AudioService;
