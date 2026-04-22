# 🎥 YouTube Playlist URL Extractor

A robust, fast NodeJS script using Playwright to extract all video URLs from any public YouTube playlist. It handles lazy-loading by automatically scrolling the page and saves the extracted URLs in multiple formats—including a comma-separated list perfect for pasting into tools like NotebookLLM.

---

## ✨ Features

- **Automated Scrolling**: Automatically scrolls to the bottom of the playlist to ensure all lazy-loaded videos are captured.
- **Dual Modes**: 
  - `--headless`: Runs invisibly in the background for maximum speed.
  - `--headed`: Opens a visible browser window so you can watch the extraction process.
- **NotebookLLM Ready**: Outputs a clean, comma-separated list of URLs specifically designed for easy importing into NotebookLLM.
- **Text File Export**: Automatically saves all results, including the playlist title and video links, to `playlist_urls.txt`.
- **Duplicate Prevention**: Intelligently filters out duplicate videos to give you a clean list.

---

## 🛠️ Prerequisites

Ensure you have [Node.js](https://nodejs.org/) installed on your machine.

---

## 🚀 Getting Started

**1. Install Dependencies**
```bash
npm install
```

**2. Install Playwright Browsers**
The script uses Playwright's Chromium browser to parse the page.
```bash
npx playwright install chromium
```

---

## ⚡ Usage

Run the script and provide the target YouTube Playlist URL along with your preferred mode (`--headless` or `--headed`).

**Headless Mode (Fastest, Invisible)**
```bash
node youtube_playlist_extractor.js "YOUR_PLAYLIST_URL" --headless
```

**Headed Mode (Visible browser window)**
```bash
node youtube_playlist_extractor.js "YOUR_PLAYLIST_URL" --headed
```

### Example:
```bash
node youtube_playlist_extractor.js "https://www.youtube.com/playlist?list=PLw-VjHDlEOgs658kAHR_LAaILBXb-sIL5" --headless
```

---

## 📄 Output

After the script finishes, it will print the results to your terminal and generate a `playlist_urls.txt` file containing:
1. **Playlist Title & Total Videos**: Basic stats about the playlist.
2. **Formatted List**: An indexed list of video titles and their corresponding URLs.
3. **NotebookLLM Format**: A comma-separated string of all video URLs for quick copy-pasting.

---

## 🛡️ Troubleshooting

- **"Invalid URL"**: Ensure your URL contains `playlist?list=`.
- **Not all videos extracted**: If the playlist is massive, YouTube might be throttling the load. The script has built-in retry logic, but extremely large playlists may require running it in `--headed` mode to visually confirm the page is loading.
- **Missing `&index=` in Output URLs**: This is intentional! The `&index=` parameter has been removed because YouTube includes hidden or deleted videos in its internal count, which makes scraper-generated indexes unreliable. Using just the video ID and playlist ID allows YouTube to dynamically resolve the correct position.
