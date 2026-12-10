"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MomentMediaService = void 0;
class MomentMediaService {
    buildPayload(characterId, selected) {
        const { moment, deliveryChannel } = selected;
        const hasConfiguredVideo = Boolean(moment.videoUrl && moment.videoUrl.trim().length > 0);
        const slug = `${characterId}_${moment.period}_${moment.mood}`
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "_")
            .replace(/^_|_$/g, "");
        const videoSource = hasConfiguredVideo
            ? moment.videoUrl.trim()
            : `assets/videos/${slug}.mp4`;
        const caption = moment.caption && moment.caption.trim().length > 0
            ? moment.caption.trim()
            : `${moment.scene} (${moment.mood})`;
        const durationSec = typeof moment.durationSec === "number" && moment.durationSec > 0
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
exports.MomentMediaService = MomentMediaService;
