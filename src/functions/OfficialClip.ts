import { KeyedObject } from '@spooder/plugin-sdk';
import type MediaPlayer from '..';

/** Long enough for a token refresh and retry, short enough that a shoutout is not left hanging. */
const TIMEOUT_MS = 8000;

export type OfficialClipResult =
  // Not the connected channel's clip, so the official API has nothing to offer.
  | { own: false }
  // Own clip: a link, or why there is none.
  | { own: true; url?: string; reason?: string };

function withTimeout<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Twitch did not answer in time')), TIMEOUT_MS);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/**
 * A video link for one of the connected channel's own clips, from Twitch's official
 * Get Clips Download endpoint. It needs the broadcaster token to carry channel:manage:clips,
 * and only answers for the channel's own clips (or ones it edits, which this does not try).
 *
 * `clipOwnerId` saves a lookup when the clip came from Get Clips; a pasted URL has none.
 */
export async function resolveOwnClipUrl(
  plugin: MediaPlayer,
  slug: string,
  clipOwnerId?: string,
): Promise<OfficialClipResult> {
  const twitch = plugin.getModule('twitch');
  if (!twitch?.callBroadcasterApi || !twitch?.getBroadcasterId) {
    return { own: false };
  }

  let own = false;
  try {
    const homeId = String(await withTimeout<string>(twitch.getBroadcasterId()));
    let ownerId = clipOwnerId;
    if (!ownerId) {
      const params = new URLSearchParams({ id: slug });
      const found = (await withTimeout<any>(
        twitch.callBroadcasterApi(`https://api.twitch.tv/helix/clips?${params}`),
      )) as KeyedObject | undefined;
      ownerId = found?.data?.[0]?.broadcaster_id;
    }
    own = ownerId === homeId;
    if (!own) {
      return { own: false };
    }

    const params = new URLSearchParams({ editor_id: homeId, broadcaster_id: homeId, clip_id: slug });
    const response = (await withTimeout<any>(
      twitch.callBroadcasterApi(`https://api.twitch.tv/helix/clips/downloads?${params}`),
    )) as KeyedObject | undefined;
    const clip = response?.data?.[0];
    const url = clip?.landscape_download_url || clip?.portrait_download_url;
    return url ? { own, url } : { own, reason: 'Twitch offered no download for this clip.' };
  } catch (e: any) {
    if (!own) {
      return { own: false };
    }
    const status = e?.response?.status ?? '';
    return {
      own,
      reason:
        status === 401
          ? 'Twitch refused: re-authorize the broadcaster account to grant channel:manage:clips.'
          : `Official clip download failed: ${e?.message ?? e}`,
    };
  }
}
