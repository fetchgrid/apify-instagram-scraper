# Instagram Reels Save Count, Account Country & Creator Email Scraper

Extract the **three highest-intent public Instagram signals** that standard web scrapers miss — **with zero Instagram session cookies, zero burner logins, and sub-2-second runtime**:

| Signal | Extraction Mode | Why Standard Scrapers Fail | Example Output |
| :--- | :--- | :--- | :--- |
| **Reels `saveCount` & `shareCount`** | `reels_with_saves` | Public web GraphQL omits bookmark & reshare counts | `@nike` Reel `DhVeGJ2ohfv` → `saveCount: 695`, `playCount: 412900` |
| **Hidden Business-Button `publicEmail`** | `creator_contacts` | Not visible in desktop web biography text | `@mkbhd` → `publicEmail: "business@mkbhd.com"` (bio text has no email) |
| **Verified `"Account based in"` Country** | `account_country` | Official transparency country (`US`, `GB`, `DE`, `JP`, `BR`) | `@duolingo` → `region: "US"`, `country: "United States"` |
| **Lookalike Similar Creators** | `similar_creators` | Recommended similar creator graph for seed expansion | `@gymshark` → 15–30 lookalike fitness & apparel creators |
| **Fast Profile Metadata** | `profile` | Clean follower/following/media counts, bio & external links | `@natgeo` → `followerCount`, `isVerified`, `externalUrl` |

---

## Quick Start Input Example

```json
{
  "mode": "reels_with_saves",
  "usernames": ["nike", "mkbhd"],
  "includeSaves": true,
  "maxPagesPerUser": 1
}
```

Switch `"mode"` to `"creator_contacts"`, `"account_country"`, `"similar_creators"`, or `"profile"` using the dropdown in Apify Console or via the Apify REST / MCP API.

## Transparent Pay-Per-Event Pricing & Free Usage

- **Zero Login / Proxy Configuration**: No Instagram cookies or residential proxy add-ons required.
- **Lightweight Container (`128–256 MB` RAM)**: Finishes typical batches in **1–3 seconds** with minimal platform compute overhead.
- **Pay Only for Delivered Dataset Items**: Failed or non-existent handles are skipped cleanly and never written to the dataset.

## Need Sub-Second Synchronous REST or Remote MCP (Zero Container Cold Start)?

For real-time pipelines in **n8n**, **Clay**, **Make**, **Claude Code**, or **Cursor** at high concurrency:

- **Free 1,000-Call API Key (30s) & Live `@handle` Tester**: https://api.fetchgrid.cc/get-api-key
- **Remote Streamable HTTP MCP**: `https://api.fetchgrid.cc/mcp`
- **npm MCP Server**: `npx -y instagram-reels-mcp`
- **n8n Community Node**: `n8n-nodes-fetchgrid`

- **Apify Store Live Listing**: [https://apify.com/onedirection11/instagram-reels-saves-country-email-scraper](https://apify.com/onedirection11/instagram-reels-saves-country-email-scraper)
- **RapidAPI Hub Live Listing**: [https://rapidapi.com/onedirection11-onedirection11-default/api/instagram-reels-save-count-country-and-email-api](https://rapidapi.com/onedirection11-onedirection11-default/api/instagram-reels-save-count-country-and-email-api)
