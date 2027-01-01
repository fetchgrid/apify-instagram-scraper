# Instagram Reels Save Count, Account Country & Creator Email Scraper (Apify Actor)

Extract the three highest-intent public Instagram signals that standard web scrapers strip out — **without providing Instagram session cookies or configuring residential proxies**:

1. **Reels `saveCount` & `shareCount`** (`mode: "reels_with_saves"`) — exact bookmark/save counts, reshare counts, plays, likes, and comments for viral creative benchmarking.
2. **Verified `"Account based in"` Country** (`mode: "account_country"`) — filter fake-location influencer profiles by Instagram's official transparency country (`US`, `GB`, `DE`, `JP`, `BR`, etc.).
3. **Two-Stage Creator Public Email & Bio-Link Waterfall** (`mode: "creator_contacts"`) — checks `public_email`, biography text, WhatsApp buttons, and linked Linktree / Beacons / portfolio contact pages.
4. **Clean Creator Profile Metadata** (`mode: "profile"`) — follower, following, media counts, verification status, and external links.

## Need Sub-Second Synchronous REST or Remote MCP (No Container Cold Start)?

For real-time pipelines in **n8n**, **Clay**, **Claude Code**, **Cursor**, or **Python/Node.js** at up to **120–200 RPS** (from **\$0.35 / 1,000 calls**, non-expiring pay-as-you-go, \$0 on failed calls):

- **Live Zero-Signup Checker & Free 1,000-Call Key (30s)**: https://api.fetchgrid.cc/get-api-key
- **Remote Streamable HTTP MCP**: `https://api.fetchgrid.cc/mcp`
- **npm MCP Server**: `npx -y instagram-reels-mcp`
- **n8n Community Node**: `n8n-nodes-fetchgrid`
