import { MomentMediaService } from "./momentMediaService";

export type RandomDropType = "none" | "audio" | "video";
export type MilestoneAutoType = "none" | "image" | "audio";

export interface MediaUnlockPayload {
  channel: string;
  period: string;
  scene: string;
  mood: string;
  videoSource: string;
  points: number;
  imageUnlocked: boolean;
  imageRequiredPoints: number;
  imageUrl: string | null;
  audioUnlocked: boolean;
  audioRequiredPoints: number;
  audioScript: string | null;
  audioUrl: string | null;
  autoMilestone: {
    triggered: MilestoneAutoType;
    message: string | null;
    imageUrl: string | null;
    audioScript: string | null;
    audioUrl: string | null;
  };
  randomDrop: {
    type: RandomDropType;
    label: string;
    caption: string;
    audioScript: string | null;
    audioUrl: string | null;
    videoUrl: string | null;
    posterUrl: string;
  };
  nextUnlock: {
    pointsRequired: number;
    pointsRemaining: number;
    label: string;
  } | null;
}

const IMAGE_UNLOCK_POINTS = 30;
const AUDIO_UNLOCK_POINTS = 60;

const VIDEO_SCENES = [
  {
    url: "/moments/velaris-stars.mp4",
    label: "Vídeo de Velaris",
    caption: "As luzes da cidade se acendem sob um céu limpo de estrelas.",
  },
  {
    url: "/moments/sidra-terrace.mp4",
    label: "Clipe da Varanda",
    caption: "A brisa fria da noite passa pela varanda enquanto o silêncio pesa menos.",
  },
];

const AUDIO_NOTES = [
  {
    label: "Nota de voz de Rhysand",
    caption: "Uma mensagem curta em voz baixa, direto pela ligação mental.",
  },
  {
    label: "Sussurro pela Corte Noturna",
    caption: "Ele fala como se estivesse ali do outro lado da sala.",
  },
];

function readStringField(
  record: Record<string, unknown>,
  keys: string[],
  fallback: string
): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return fallback;
}

function getBaseMediaRecord(
  mediaService: MomentMediaService,
  characterId: string,
  momentResult: unknown
): Record<string, unknown> {
  try {
    const serviceAny = mediaService as unknown as Record<string, unknown>;
    if (typeof serviceAny.buildPayload === "function") {
      const fn = serviceAny.buildPayload as (...args: unknown[]) => unknown;
      const result = fn.length >= 2
        ? fn.call(mediaService, characterId, momentResult)
        : fn.call(mediaService, momentResult);

      if (result && typeof result === "object") {
        return result as Record<string, unknown>;
      }
    }
  } catch {
    // Fallback seguro caso a assinatura do MomentMediaService varie
  }

  return momentResult && typeof momentResult === "object"
    ? (momentResult as Record<string, unknown>)
    : {};
}

function rollRandomDrop(
  cleanedReply: string,
  generatedAudioUrl: string | null
): MediaUnlockPayload["randomDrop"] {
  const roll = Math.random();

  if (roll < 0.25 && cleanedReply.length > 0) {
    const pick = AUDIO_NOTES[Math.floor(Math.random() * AUDIO_NOTES.length)];
    return {
      type: "audio",
      label: pick.label,
      caption: pick.caption,
      audioScript: cleanedReply,
      audioUrl: generatedAudioUrl,
      videoUrl: null,
      posterUrl: "/rhysand-avatar.jpeg",
    };
  }

  if (roll < 0.5) {
    const pick = VIDEO_SCENES[Math.floor(Math.random() * VIDEO_SCENES.length)];
    return {
      type: "video",
      label: pick.label,
      caption: pick.caption,
      audioScript: null,
      audioUrl: null,
      videoUrl: pick.url,
      posterUrl: "/rhysand-avatar.jpeg",
    };
  }

  return {
    type: "none",
    label: "Apenas texto",
    caption: "",
    audioScript: null,
    audioUrl: null,
    videoUrl: null,
    posterUrl: "/rhysand-avatar.jpeg",
  };
}

export function buildUnlockedMedia(
  mediaService: MomentMediaService,
  characterId: string,
  momentResult: unknown,
  friendshipPoints: number,
  replyText: string,
  previousPoints = 0,
  generatedAudioUrl: string | null = null
): MediaUnlockPayload {
  const base = getBaseMediaRecord(mediaService, characterId, momentResult);

  const channel = readStringField(base, ["channel", "mediaChannel"], "chat_video");
  const period = readStringField(base, ["period", "timePeriod"], "night");
  const scene = readStringField(
    base,
    ["scene", "momentTitle", "title", "description"],
    "Varanda estrelada em Velaris"
  );
  const mood = readStringField(base, ["mood", "tone", "atmosphere"], "sereno e intenso");
  const videoSource = readStringField(
    base,
    ["videoSource", "source", "mediaSource"],
    "local_preview"
  );

  const safePoints = Number.isFinite(friendshipPoints) ? friendshipPoints : 0;
  const safePrevPoints = Number.isFinite(previousPoints) ? previousPoints : 0;

  const imageUnlocked = safePoints >= IMAGE_UNLOCK_POINTS;
  const audioUnlocked = safePoints >= AUDIO_UNLOCK_POINTS;

  const imageUrl = imageUnlocked ? "/rhysand-avatar.jpeg" : null;
  const cleanedReply = (replyText ?? "").replace(/\s+/g, " ").trim();
  const audioScript = audioUnlocked && cleanedReply.length > 0 ? cleanedReply : null;
  const audioUrl = audioUnlocked ? generatedAudioUrl : null;

  const crossedAudio = safePrevPoints < AUDIO_UNLOCK_POINTS && safePoints >= AUDIO_UNLOCK_POINTS;
  const crossedImage = safePrevPoints < IMAGE_UNLOCK_POINTS && safePoints >= IMAGE_UNLOCK_POINTS;

  let autoMilestone: MediaUnlockPayload["autoMilestone"] = {
    triggered: "none",
    message: null,
    imageUrl: null,
    audioScript: null,
    audioUrl: null,
  };

  if (crossedAudio) {
    autoMilestone = {
      triggered: "audio",
      message: `Rhysand alcançou ${safePoints} pts e enviou um áudio automaticamente.`,
      imageUrl,
      audioScript: cleanedReply || "As sombras de Velaris sussurram o seu nome esta noite.",
      audioUrl: generatedAudioUrl,
    };
  } else if (crossedImage) {
    autoMilestone = {
      triggered: "image",
      message: `Rhysand alcançou ${safePoints} pts e enviou uma imagem automaticamente.`,
      imageUrl: "/rhysand-avatar.jpeg",
      audioScript: null,
      audioUrl: null,
    };
  }

  const randomDrop = rollRandomDrop(cleanedReply, generatedAudioUrl);

  let nextUnlock: MediaUnlockPayload["nextUnlock"] = null;
  if (!imageUnlocked) {
    nextUnlock = {
      pointsRequired: IMAGE_UNLOCK_POINTS,
      pointsRemaining: Math.max(0, IMAGE_UNLOCK_POINTS - safePoints),
      label: "Imagem do momento",
    };
  } else if (!audioUnlocked) {
    nextUnlock = {
      pointsRequired: AUDIO_UNLOCK_POINTS,
      pointsRemaining: Math.max(0, AUDIO_UNLOCK_POINTS - safePoints),
      label: "Áudio de voz",
    };
  }

  return {
    channel,
    period,
    scene,
    mood,
    videoSource,
    points: safePoints,
    imageUnlocked,
    imageRequiredPoints: IMAGE_UNLOCK_POINTS,
    imageUrl,
    audioUnlocked,
    audioRequiredPoints: AUDIO_UNLOCK_POINTS,
    audioScript,
    audioUrl,
    autoMilestone,
    randomDrop,
    nextUnlock,
  };
}