# Lateral Question Archive — static site package

A no-build, no-backend static website for browsing the curated `Lateral with Tom Scott` Q&A dataset. The Questions page searches question wording, answers, clue notes, guests, and episode titles; filters narrow by episode and segment type. The Episodes page lists releases newest first with externally hosted episode artwork, guests, dates, and official episode links. Artwork is loaded directly from `https://lateralcast.com/episodes/images/<number>.webp`. The Guests page groups guests alphabetically and includes an A–Z jump index to each initial. Clue notes and answers can be revealed on demand.

Question and answer wording is verbatim from authorized transcript pages; clue notes are paraphrased. No ranking data is included. Episode titles and episode-detail buttons link to the official episode pages. Spotify episode URLs are sourced from the public player embeds on the official episode pages and bundled in `spotify-data.js` for the archive's question experience.

## Publish with GitHub Pages

1. Unzip `lateral-site.zip`. The ZIP contains `index.html` at its root.
2. Put the extracted files at the root of a GitHub repository (or the root of the branch/folder you will publish).
3. Commit and push the files.
4. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, then select the branch and `/ (root)` folder.
5. Open the Pages URL shown by GitHub. The site is static and works on GitHub Pages' HTTPS origin.

You can also deploy the extracted folder to any static host. For a local preview, serve the folder with `python3 -m http.server 8000` from inside `site/`, or run `python3 -m http.server 8000 --directory site` from the project root.

## Update the bundled data

Merge a reviewed batch and rebuild the data exports from the project root, then run `python3 build_site.py`. The site script refreshes `site/data.js`, `site/spotify-data.js`, and `lateral-site.zip` using the canonical dataset plus `spotify_links.json`. The generated site remains self-contained and can also be opened directly as a local `index.html` file.

## WebMCP

The page registers three read-only tools: `list_lateral_episodes`, `search_lateral_questions`, and `get_lateral_question`. Chrome's current early preview requires Chromium 146+ and `chrome://flags/#enable-webmcp-testing`; open the site over HTTPS and relaunch Chrome after enabling the flag. Chrome has no universal tools menu: a WebMCP-capable agent/client must discover the page tools. The status message confirms registration when possible; inspect support and list tools in DevTools Console with `document.modelContext?.getTools ? await document.modelContext.getTools() : 'WebMCP API unavailable'`. The ordinary website does not depend on WebMCP. See the [Chrome WebMCP guide](https://developer.chrome.com/docs/modern-web-guidance/guides/webmcp/webmcp) for current support details.
