import { CharacterProfile, DailyMoment, RelationshipState, TimePeriod } from "./memoryEngine";

export type DeliveryChannel = "chat_video" | "feed_story";

export interface SelectedMomentResult {
  moment: DailyMoment;
  deliveryChannel: DeliveryChannel;
  reason: string;
}

export class MomentSelector {
  public selectMoment(params: {
    character: CharacterProfile;
    state: RelationshipState;
    period?: TimePeriod;
    preferredChannel?: DeliveryChannel;
    lastScene?: string;
  }): SelectedMomentResult {
    const { character, state, period, preferredChannel, lastScene } = params;
    const moments = character.daily_moments;

    if (!moments || moments.length === 0) {
      throw new Error(`Personagem ${character.id} não possui daily_moments configurados.`);
    }

    const byPeriod = period ? moments.filter((m) => m.period === period) : moments;
    const periodPool = byPeriod.length > 0 ? byPeriod : moments;

    const withoutLastScene =
      lastScene && periodPool.length > 1
        ? periodPool.filter((m) => m.scene !== lastScene)
        : periodPool;

    const candidates = withoutLastScene.length > 0 ? withoutLastScene : periodPool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];

    const deliveryChannel: DeliveryChannel =
      preferredChannel ?? (state.friendshipLevel >= 3 ? "chat_video" : "feed_story");

    const reason = `Período: ${chosen.period} | Clima: ${chosen.mood} | Amizade: ${state.friendshipLevel}/5 | Canal: ${deliveryChannel}`;

    return {
      moment: chosen,
      deliveryChannel,
      reason,
    };
  }
}