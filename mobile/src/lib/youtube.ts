/**
 * Same rules as LiveStream::embedUrl on the server, for previews: the
 * player address of a YouTube video or channel link, else null (the link
 * then shows as a "Tonton live" button).
 */
export function youtubePreview(url: string): string | null {
    const match = url
        .trim()
        .match(/^https?:\/\/(?:www\.|m\.)?([^/?#]+)([^?#]*)(\?[^#]*)?/i);

    if (!match) return null;

    const host = match[1]!.toLowerCase();
    const path = match[2] ?? '';
    const query = match[3] ?? '';
    const player = 'playsinline=1&rel=0&mute=1&controls=1';
    let id: string | null = null;

    if (host === 'youtu.be') {
        id = path.replace(/\//g, '');
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        const channel = path.match(/^\/channel\/(UC[A-Za-z0-9_-]{22})/);

        if (channel) {
            return `https://www.youtube.com/embed/live_stream?channel=${channel[1]}&${player}`;
        }

        id =
            query.match(/[?&]v=([^&]+)/)?.[1] ??
            path.match(/^\/(?:live|embed|shorts)\/([^/?]+)/)?.[1] ??
            null;
    }

    return id && /^[A-Za-z0-9_-]{11}$/.test(id)
        ? `https://www.youtube-nocookie.com/embed/${id}?${player}`
        : null;
}

/**
 * "Theme : sub - Speaker (Church)": the part after the last " - " or " | "
 * (usually the speaker) goes on a smaller line under the title. Same rule
 * as the website.
 */
export function splitTitle(title: string): {
    main: string;
    detail: string | null;
} {
    const match = title.match(/^(.{8,}?)\s+[-–—|]\s+([^-–—|]{3,})$/);

    return match?.[1] && match[2]
        ? { main: match[1].trim(), detail: match[2].trim() }
        : { main: title, detail: null };
}
