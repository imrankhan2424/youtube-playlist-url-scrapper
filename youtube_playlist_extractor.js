/**
 * YouTube Playlist URL Extractor
 *
 * Commands:
 *   node youtube_playlist_extractor.js "PLAYLIST_URL" --headless   (invisible, faster)
 *   node youtube_playlist_extractor.js "PLAYLIST_URL" --headed     (watch the browser)
 *
 * Install deps first:
 *   npm install playwright
 *   npx playwright install chromium
 */

const { chromium } = require("playwright");

// ── Helpers ───────────────────────────────────────────────────────────────────
const c = {
  reset:  "\x1b[0m",
  bold:   "\x1b[1m",
  dim:    "\x1b[2m",
  red:    "\x1b[31m",
  green:  "\x1b[32m",
  yellow: "\x1b[33m",
  blue:   "\x1b[34m",
  cyan:   "\x1b[36m",
  white:  "\x1b[37m",
  gray:   "\x1b[90m",
};

function box(lines, color = c.cyan) {
  const width = 68;
  const top    = color + "+" + "-".repeat(width) + "+" + c.reset;
  const bottom = color + "+" + "-".repeat(width) + "+" + c.reset;
  const mid = lines.map((l) => {
    const visible = l.replace(/\x1b\[[0-9;]*m/g, "");
    const pad = width - visible.length;
    return color + "| " + c.reset + l + " ".repeat(Math.max(0, pad - 2)) + color + " |" + c.reset;
  });
  return [top, ...mid, bottom].join("\n");
}

// ── Core ──────────────────────────────────────────────────────────────────────
async function extractPlaylistUrls(playlistUrl, headed) {
  if (!playlistUrl || !playlistUrl.includes("playlist?list=")) {
    console.error(c.red + "Invalid URL." + c.reset);
    process.exit(1);
  }

  const listId = new URL(playlistUrl).searchParams.get("list");

  const browser = await chromium.launch({ headless: !headed, slowMo: headed ? 50 : 0 });
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });
  const page = await context.newPage();

  await page.route("**/*", (route) => {
    if (["image", "font", "media"].includes(route.request().resourceType())) {
      route.abort();
    } else {
      route.continue();
    }
  });

  await page.goto(playlistUrl, { waitUntil: "domcontentloaded", timeout: 30000 });

  console.log(c.yellow + "Scrolling to load all videos..." + c.reset);
  let previousCount = 0;
  let stableRounds = 0;

  while (stableRounds < 3) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500);
    const currentCount = await page.evaluate(
      () => document.querySelectorAll("ytd-playlist-video-renderer").length
    );
    if (currentCount === previousCount) {
      stableRounds++;
    } else {
      stableRounds = 0;
      previousCount = currentCount;
      process.stdout.write(`\r   ${c.gray}Found ${c.white}${currentCount}${c.gray} videos so far...${c.reset}`);
    }
  }
  process.stdout.write("\n");

  const rawItems = await page.evaluate(() => {
    const renderers = document.querySelectorAll("ytd-playlist-video-renderer");
    return Array.from(renderers).map((el) => {
      const anchor = el.querySelector("a#video-title");
      const href = anchor ? anchor.getAttribute("href") : null;
      const title = anchor ? anchor.textContent.trim() : null;
      const indexEl = el.querySelector("#index");
      const rawIndex = indexEl ? indexEl.textContent.trim() : null;
      const position = rawIndex && !isNaN(rawIndex) ? parseInt(rawIndex, 10) : null;
      return { href, title, position };
    });
  });

  const seen = new Set();
  const videos = rawItems
    .filter((item) => item.href && item.href.includes("v="))
    .sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity))
    .reduce((acc, item) => {
      const match = item.href.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
      if (match) {
        const videoId = match[1];
        if (!seen.has(videoId)) {
          seen.add(videoId);
          const idx = item.position ?? acc.length + 1;
          acc.push({
            position: idx,
            title: item.title,
            // ✅ FIX: &index= removed — it was unreliable due to hidden/deleted
            // videos in the playlist that YouTube counts but the scraper can't see.
            // v= and list= are sufficient; YouTube resolves the real position itself.
            url: `https://www.youtube.com/watch?v=${videoId}&list=${listId}`,
          });
        }
      }
      return acc;
    }, []);

  const playlistTitle = await page
    .evaluate(() => {
      const selectors = [
        "h1.ytd-playlist-header-renderer yt-formatted-string",
        "h1.ytd-playlist-sidebar-primary-info-renderer",
        "#title h1",
        "ytd-playlist-header-renderer h1",
        ".metadata-wrapper h1",
        "h1",
      ];
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el && el.textContent.trim()) return el.textContent.trim();
      }
      return "Unknown Playlist";
    })
    .catch(() => "Unknown Playlist");

  if (playlistTitle === "Unknown Playlist") {
    const h1s = await page.evaluate(() =>
      Array.from(document.querySelectorAll("h1")).map((el) => el.textContent.trim()).filter(Boolean)
    );
    if (h1s.length) console.log(c.yellow + "h1 found: " + JSON.stringify(h1s) + c.reset);
  }

  await browser.close();
  return { title: playlistTitle, videos };
}

// ── Main ──────────────────────────────────────────────────────────────────────
(async () => {
  const args = process.argv.slice(2);
  const playlistUrl = args.find((a) => a.startsWith("http"));
  const mode = args.find((a) => a === "--headed" || a === "--headless");

  if (!playlistUrl || !mode) {
    console.log("");
    console.log(c.bold + "Usage:" + c.reset);
    console.log('  node youtube_playlist_extractor.js "PLAYLIST_URL" ' + c.green + "--headless" + c.reset + "   (invisible, faster)");
    console.log('  node youtube_playlist_extractor.js "PLAYLIST_URL" ' + c.cyan  + "--headed"   + c.reset + "     (watch the browser)");
    console.log("");
    process.exit(1);
  }

  const headed = mode === "--headed";
  console.log("\n" + c.bold + c.blue + "YouTube Playlist Extractor" + c.reset);
  console.log(c.gray + "  Mode : " + (headed ? "headed (browser visible)" : "headless (invisible)") + c.reset + "\n");

  const { title, videos } = await extractPlaylistUrls(playlistUrl, headed);

  // ── Section 1: Title - URL ─────────────────────────────────────────────────
  console.log("\n" + c.bold + c.cyan + " VIDEOS" + c.reset);
  console.log(c.cyan + "-".repeat(70) + c.reset);

  videos.forEach(({ position, title: t, url }) => {
    const num  = c.gray + String(position).padStart(3, " ") + "." + c.reset;
    const name = c.bold + c.white + (t || "Untitled") + c.reset;
    const link = c.blue + url + c.reset;
    console.log(num + "  " + name + c.gray + "  -  " + c.reset + link);
  });

  // ── Section 2: Comma-separated for NotebookLLM ───────────────────────────
  const commaSeparated = videos.map(({ url }) => url).join(", ");

  console.log("\n" + c.bold + c.yellow + " NOTEBOOKLLM — comma-separated URLs" + c.reset);
  console.log(c.yellow + "-".repeat(70) + c.reset);
  console.log(commaSeparated);
  console.log(c.yellow + "-".repeat(70) + c.reset);

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log("\n" + box([
    c.bold + "Playlist : " + c.reset + c.yellow + title + c.reset,
    c.bold + "Total    : " + c.reset + c.green + videos.length + " videos extracted" + c.reset,
  ]));

  // ── Save to file ──────────────────────────────────────────────────────────
  const fs = require("fs");
  const outputFile = "playlist_urls.txt";
  const lines = [
    "Playlist : " + title,
    "Total    : " + videos.length + " videos",
    "",
    "VIDEOS",
    "-".repeat(70),
    ...videos.map(({ position, title: t, url }) =>
      String(position).padStart(3, " ") + ".  " + (t || "Untitled") + "  -  " + url
    ),
    "",
    "NOTEBOOKLLM — comma-separated URLs",
    "-".repeat(70),
    commaSeparated,
  ];
  fs.writeFileSync(outputFile, lines.join("\n"), "utf-8");
  console.log(c.gray + "\nSaved to " + outputFile + "\n" + c.reset);
})();