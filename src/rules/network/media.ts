const NETWORK_NO_SOURCE = 3;

/**
 * Resolved URLs of <video>/<audio> elements that could not load. Chrome reports status 0 for media requests, so the
 * element's own state is the only sign of failure: it has a MediaError, or it has a source but found nothing usable.
 */
export function failedMediaUrls(doc: Document): Set<string> {
  const failed = new Set<string>();
  for (const media of Array.from(doc.querySelectorAll<HTMLMediaElement>('video, audio'))) {
    const sources = [media.currentSrc, media.src, ...Array.from(media.querySelectorAll('source'), (s) => s.src)].filter(
      Boolean,
    );
    if (sources.length === 0) continue;
    if (media.error || media.networkState === NETWORK_NO_SOURCE) for (const url of sources) failed.add(url);
  }
  return failed;
}
