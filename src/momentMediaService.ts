import { DailyMoment } from "./memoryEngine";
import { DeliveryChannel, SelectedMomentResult } from "./momentSelector";

export interface MomentMediaPayload {
  characterId: string;
  period: DailyMoment["period"];
  mood: string;
  scene: string;
  channel: DeliveryChannel;
  videoSource: string;
  caption: string;
  durationSec: number;
  isPlaceholder: boolean;
}

export class MomentMediaService {
  public buildPayload(characterId: string, selected: SelectedMomentResult): MomentMediaPayload {
    const { moment, deliveryChannel } = selected;
    const hasConfiguredVideo = Boolean(moment.videoUrl && moment.videoUrl.trim().length > 0);

    const slug = `${characterId}_${moment.period}_${moment.mood}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

    const videoSource = hasConfiguredVideo
      ? moment.videoUrl!.trim()
      : `assets/videos/${slug}.mp4`;

    const caption =
      moment.caption && moment.caption.trim().length > 0
        ? moment.caption.trim()
        : `${moment.scene} (${moment.mood})`;

    const durationSec =
      typeof moment.durationSec === "number" && moment.durationSec > 0
        ? moment.durationSec
        : deliveryChannel === "chat_video"
          ? 12
          : 8;

    return {
      characterId,
      period: moment.period,
      mood: moment.mood,
      scene: moment.scene,
      channel: deliveryChannel,
      videoSource,
      caption,
      durationSec,
      isPlaceholder: !hasConfiguredVideo,
    };
  }
}