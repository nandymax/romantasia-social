import { MomentMediaService } from "./momentMediaService";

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
  nextUnlock: {
    pointsRequired: number;
    pointsRemaining: number;
    label: string;
  } | null;
}

const IMAGE_UNLOCK_POINTS = 30;
const AUDIO_UNLOCK_POINTS = 60;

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

export function buildUnlockedMedia(
  mediaService: MomentMediaService,
  characterId: string,
  momentResult: unknown,
  friendshipPoints: number,
  replyText: string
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
  const imageUnlocked = safePoints >= IMAGE_UNLOCK_POINTS;
  const audioUnlocked = safePoints >= AUDIO_UNLOCK_POINTS;

  const imageUrl = imageUnlocked ? "/rhysand-avatar.jpeg" : null;

  const cleanedReply = (replyText ?? "").replace(/\s+/g, " ").trim();
  const audioScript = audioUnlocked && cleanedReply.length > 0 ? cleanedReply : null;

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
    nextUnlock,
  };
}