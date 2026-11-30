/**
 * A direct link to a Twitch clip's video file, so the overlay can play it in a <video> element
 * instead of Twitch's embed (which can stop at a content warning or a play button).
 *
 * This uses the private GraphQL API behind twitch.tv's own player, identifying itself with that
 * player's public client id. It is not a supported API: Twitch can change or block it at any
 * time, and using it may be against their terms. It sends no account token. It also plays clips
 * without Twitch's content warnings. That is why it only runs when the streamer turns on
 * 'direct_clips', and why every failure here just means "use the embed".
 */
const GQL_URL = 'https://gql.twitch.tv/gql';
const WEB_CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko';
const TIMEOUT_MS = 5000;
const SLUG = /^[A-Za-z0-9_-]+$/;
/** The best rendition up to this height is enough for an overlay. */
const MAX_HEIGHT = 1080;

const QUERY =
  'query($slug: ID!){ clip(slug: $slug){ ' +
  'playbackAccessToken(params:{platform:"web",playerBackend:"mediaplayer",playerType:"site"}){signature value} ' +
  'videoQualities{quality sourceURL} } }';

interface Quality {
  quality: string;
  sourceURL: string;
}

export async function resolveClipVideoUrl(slug: string): Promise<string | undefined> {
  if (!SLUG.test(slug)) {
    return undefined;
  }

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(GQL_URL, {
      method: 'POST',
      headers: { 'Client-ID': WEB_CLIENT_ID, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: QUERY, variables: { slug } }),
      signal: abort.signal,
    });
    if (!response.ok) {
      return undefined;
    }

    const clip = ((await response.json()) as any)?.data?.clip;
    const token = clip?.playbackAccessToken;
    const qualities: Quality[] = clip?.videoQualities ?? [];
    const best = qualities
      .filter((q) => q.sourceURL && Number(q.quality) <= MAX_HEIGHT)
      .sort((a, b) => Number(b.quality) - Number(a.quality))[0];
    if (!best || !token?.signature || !token?.value) {
      return undefined;
    }

    const url = new URL(best.sourceURL);
    url.searchParams.set('sig', token.signature);
    url.searchParams.set('token', token.value);
    return url.protocol === 'https:' ? url.href : undefined;
  } catch (e) {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
