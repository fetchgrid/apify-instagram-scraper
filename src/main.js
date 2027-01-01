import { Actor, log } from 'apify';

const API_BASE = 'https://api.fetchgrid.cc';

function normalizeHandle(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  const cleaned = s
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .split(/[/?#]/)[0]
    .replace(/^@/, '')
    .trim()
    .toLowerCase();
  if (!cleaned || !/^[a-z0-9._]{1,30}$/.test(cleaned)) return null;
  return cleaned;
}

async function callGateway(route, payload, apiKey) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await fetch(`${API_BASE}${route}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'fetchgrid-apify-actor/0.1.0',
      },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let json = {};
    try {
      json = JSON.parse(text);
    } catch {
      json = { ok: false, raw: text.slice(0, 200) };
    }
    if (res.status === 200) return { status: 200, json };
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      await new Promise((r) => setTimeout(r, 1200 * attempt));
      continue;
    }
    return { status: res.status, json };
  }
  return { status: 503, json: { ok: false } };
}

await Actor.init();

try {
  const input = (await Actor.getInput()) || {};
  const mode = input.mode || 'reels_with_saves';
  const rawList = Array.isArray(input.usernames) ? input.usernames : ['nike'];
  const includeSaves = input.includeSaves !== false;
  const maxPages = Math.max(1, Math.min(10, Number(input.maxPagesPerUser) || 1));
  const apiKey = String(input.apiKey || process.env.FETCHGRID_UPSTREAM_KEY || '').trim();

  if (!apiKey) {
    throw new Error(
      'No API key configured. Provide input.apiKey (claim 1,000 free calls in 30s at https://api.fetchgrid.cc/get-api-key) or configure FETCHGRID_UPSTREAM_KEY on the Actor.'
    );
  }

  const handles = [...new Set(rawList.map(normalizeHandle).filter(Boolean))];
  log.info(`Starting Instagram extraction`, { mode, handlesCount: handles.length, maxPages });

  for (const username of handles) {
    if (mode === 'reels_with_saves') {
      let cursor = '';
      for (let page = 1; page <= maxPages; page++) {
        const body = {
          username,
          includeSaves,
          includeShares: includeSaves,
        };
        if (cursor) body.paginationToken = cursor;
        const { status, json } = await callGateway('/v1/instagram/reels', body, apiKey);
        if (status !== 200 || !json?.data) {
          log.warning(`Skipping @${username} page ${page} (HTTP ${status})`);
          break;
        }
        const items = json.data.items || json.data.reels || [];
        const rows = items.map((it) => {
          const code = it.shortcode || it.code || null;
          return {
            username,
            mode,
            shortcode: code,
            url: code ? `https://www.instagram.com/reel/${code}/` : null,
            playCount: it.playCount ?? it.play_count ?? null,
            saveCount: it.saveCount ?? it.save_count ?? null,
            shareCount: it.shareCount ?? it.share_count ?? null,
            likeCount: it.likeCount ?? it.like_count ?? null,
            commentCount: it.commentCount ?? it.comment_count ?? null,
            caption: it.caption ?? null,
            takenAt: it.takenAt ?? it.taken_at ?? null,
          };
        });
        if (rows.length > 0) {
          await Actor.pushData(rows);
        }
        cursor = json.data.nextPaginationToken || json.data.paginationToken || json.data.endCursor || '';
        if (!cursor) break;
      }
    } else if (mode === 'account_country') {
      const { status, json } = await callGateway('/v1/instagram/about', { username, countryOnly: true }, apiKey);
      if (status === 200 && json?.data) {
        await Actor.pushData({
          username,
          mode,
          country: json.data.country ?? null,
          region: json.data.region ?? json.data.country_code ?? null,
          isVerified: json.data.isVerified ?? json.data.is_verified ?? null,
          url: `https://www.instagram.com/${username}/`,
        });
      } else {
        log.warning(`Country lookup returned HTTP ${status} for @${username}`);
      }
    } else if (mode === 'creator_contacts') {
      const { status, json } = await callGateway(
        '/v1/instagram/creator-contacts',
        { username, includeBioLinks: true, includeCrossPlatform: true },
        apiKey
      );
      if (status === 200 && json?.data) {
        const d = json.data;
        await Actor.pushData({
          username,
          mode,
          emails: d.emails || (d.public_email ? [d.public_email] : []),
          publicEmail: d.public_email ?? d.publicEmail ?? null,
          whatsappNumber: d.whatsapp_number ?? d.whatsappNumber ?? null,
          followerCount: d.followerCount ?? d.follower_count ?? null,
          bioLinks: d.bio_links ?? d.bioLinks ?? [],
          url: `https://www.instagram.com/${username}/`,
        });
      } else {
        log.warning(`Contacts lookup returned HTTP ${status} for @${username}`);
      }
    } else {
      const { status, json } = await callGateway('/v1/instagram/profile', { username }, apiKey);
      if (status === 200 && json?.data) {
        const u = json.data.user || json.data;
        await Actor.pushData({
          username: u.username || username,
          mode: 'profile',
          fullName: u.fullName ?? u.full_name ?? null,
          followerCount: u.followerCount ?? u.follower_count ?? null,
          followingCount: u.followingCount ?? u.following_count ?? null,
          mediaCount: u.mediaCount ?? u.media_count ?? null,
          isVerified: u.isVerified ?? u.is_verified ?? null,
          biography: u.biography ?? null,
          externalUrl: u.externalUrl ?? u.external_url ?? null,
          url: `https://www.instagram.com/${username}/`,
        });
      } else {
        log.warning(`Profile lookup returned HTTP ${status} for @${username}`);
      }
    }
  }
} finally {
  await Actor.exit();
}
