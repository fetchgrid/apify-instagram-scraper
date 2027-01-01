import { Actor, log } from 'apify';

const API_BASE = 'https://api.fetchgrid.cc';
const BIO_EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,15}/g;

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

function extractCleanEmails(userObj) {
  const found = [];
  for (const k of ['public_email', 'publicEmail', 'businessEmail', 'email']) {
    const v = String(userObj?.[k] || '').trim().toLowerCase();
    if (v && v.includes('@') && !found.includes(v)) found.push(v);
  }
  const bio = String(userObj?.biography || '');
  const matches = bio.match(BIO_EMAIL_RE) || [];
  for (const raw of matches) {
    const clean = raw.trim().toLowerCase().replace(/\.+$/, '');
    if (clean && !found.includes(clean)) found.push(clean);
  }
  return found;
}

async function callGateway(method, route, payload, apiKey) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const opts = {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'User-Agent': 'fetchgrid-apify-actor/0.1.1',
      },
    };
    if (method === 'POST' && payload !== null) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(payload);
    }
    const res = await fetch(`${API_BASE}${route}`, opts);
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
  const rawList = Array.isArray(input.usernames) && input.usernames.length > 0 ? input.usernames : ['nike', 'mkbhd'];
  const includeSaves = input.includeSaves !== false;
  const maxPages = Math.max(1, Math.min(10, Number(input.maxPagesPerUser) || 1));
  const apiKey = String(input.apiKey || process.env.FETCHGRID_UPSTREAM_KEY || '').trim();

  if (!apiKey) {
    await Actor.exit('Missing API configuration. Configure FETCHGRID_UPSTREAM_KEY on the Actor or pass input.apiKey.', {
      exitCode: 1,
    });
  }

  const handles = [...new Set(rawList.map(normalizeHandle).filter(Boolean))];
  log.info('Starting Instagram extraction', { mode, handlesCount: handles.length, maxPages });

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
        const { status, json } = await callGateway('POST', '/v1/instagram/reels', body, apiKey);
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
            caption:
              typeof it.caption === 'object' && it.caption !== null
                ? it.caption.text ?? null
                : it.caption ?? null,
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
      const { status, json } = await callGateway(
        'POST',
        '/v1/instagram/about',
        { username, countryOnly: true },
        apiKey
      );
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
        'GET',
        `/v1/info?username_or_id_or_url=${encodeURIComponent(username)}`,
        null,
        apiKey
      );
      if (status === 200 && json?.data) {
        const u = json.data.user || json.data;
        const emails = extractCleanEmails(u);
        const bioLinksRaw = u.bio_links || u.bioLinks || [];
        const bioLinks = Array.isArray(bioLinksRaw)
          ? bioLinksRaw.map((b) => (typeof b === 'string' ? b : b?.url)).filter(Boolean)
          : [];
        const ext = u.external_url ?? u.externalUrl ?? null;
        if (ext && !bioLinks.includes(ext)) bioLinks.unshift(ext);
        await Actor.pushData({
          username: u.username || username,
          mode,
          fullName: u.full_name ?? u.fullName ?? null,
          followerCount: u.follower_count ?? u.followerCount ?? null,
          isVerified: u.is_verified ?? u.isVerified ?? null,
          emails,
          publicEmail: emails[0] || null,
          contactPhoneNumber: u.contact_phone_number ?? u.contactPhoneNumber ?? null,
          category: u.category_name ?? u.category ?? null,
          externalUrl: ext,
          bioLinks,
          biography: u.biography ?? null,
          url: `https://www.instagram.com/${username}/`,
        });
      } else {
        log.warning(`Contacts lookup returned HTTP ${status} for @${username}`);
      }
    } else if (mode === 'similar_creators') {
      const { status, json } = await callGateway(
        'GET',
        `/v1/similar_accounts?username_or_id_or_url=${encodeURIComponent(username)}`,
        null,
        apiKey
      );
      if (status === 200 && json?.data) {
        const list = json.data.users || json.data.items || json.data.accounts || [];
        const rows = list.map((it) => ({
          seedUsername: username,
          username: it.username || null,
          mode,
          fullName: it.full_name ?? it.fullName ?? null,
          isVerified: it.is_verified ?? it.isVerified ?? null,
          isPrivate: it.is_private ?? it.isPrivate ?? null,
          url: it.username ? `https://www.instagram.com/${it.username}/` : null,
        }));
        if (rows.length > 0) await Actor.pushData(rows);
      } else {
        log.warning(`Similar accounts lookup returned HTTP ${status} for @${username}`);
      }
    } else {
      const { status, json } = await callGateway('POST', '/v1/instagram/profile', { username }, apiKey);
      if (status === 200 && json?.data) {
        const u = json.data.user || json.data;
        const emails = extractCleanEmails(u);
        await Actor.pushData({
          username: u.username || username,
          mode: 'profile',
          fullName: u.fullName ?? u.full_name ?? null,
          followerCount: u.followerCount ?? u.follower_count ?? null,
          followingCount: u.followingCount ?? u.following_count ?? null,
          mediaCount: u.mediaCount ?? u.media_count ?? null,
          isVerified: u.isVerified ?? u.is_verified ?? null,
          emails,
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
