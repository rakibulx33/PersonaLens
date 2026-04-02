# PersonaLens Extension Workflow

This document details the end-to-end architecture and workflow of the PersonaLens Chrome extension. Since it has been tailored specifically for Facebook, the overview relies on describing how the system pulls DOM elements from Facebook interfaces and passes them off to be scrutinized by an AI model.

## 1. Initial Trigger & Injection

The process begins through one of two ways:
1. **Programmatic Injection:** The User clicks "Analyze This Page" from the extension popup. `popup.js` detects the active Facebook tab, injects `ui/overlay.css`, scraping scripts, UI logic, and `content.js`, bypassing the need for manual navigation.
2. **Standard Load:** If navigation matches `https://facebook.com/*`, `content.js` and its dependencies execute automatically in the background at `document_idle`.

Once `content.js` is active, it summons a Floating Action Button (FAB) labeled "🔭 Analyze" to hover statically on the bottom right of the page. Clicking this button initializes the main scraping sequence.

## 2. Auto-Scrolling & Lazy-Loading (`ui/scrollLoader.js`)

Most modern web apps lazily load text only when an element enters the viewport. For rich data extraction, PersonaLens must manually scroll the page.

1. `content.js` initiates `loadPlatformContent('facebook', onProgress)`.
2. The process iteratively calls `window.scrollTo` to the bottom of the page up to 1000 times (Infinite scroll baseline), stopping automatically if no new data loads.
3. For Facebook, `scrollLoader.js` actively hunts for elements matching `[role="button"][tabindex="0"], [data-testid="post-expander"]` with text like `"See more"`.
4. It programmatically `.click()`s these elements, awaiting a small `setTimeout` to let Facebook reveal truncated paragraphs of text.

## 3. DOM Scraping (`scrapers/index.js` & `scrapers/facebook.js`)

After scrolling stops, content extraction begins via `detectAndScrape()`.

### Primary Extractor
Since the target is Facebook, `scrapeFacebook(maxPosts)` pulls specific structured metadata arrays. It uses resilient element selector definitions through helper functions (`qFirst`, `qAllMulti`) intended to counter Facebook's minified class names.
- **Name:** Targets `h1`, `[data-testid="profile_name"]`, etc.
- **Biographical Info:** Grabs elements like `[data-testid="profile_intro_card"]`.
- **Primary Posts:** Searches for elements containing user authored threads: `[data-ad-rendering-role="story_message"]` and similar.
- **Comments & Replies:** Specifically categorizes comments differently from posts (e.g., `div[aria-label*="comment"]`) to give them higher weight—replies convey more spontaneous personality markers.

### Secondary Fallback (Generic Extractor)
If the structured extraction surfaces less than 80 words (which occurs frequently if Facebook changes DOM attributes), `scrapers/index.js` triggers `scrapeGeneric()`.
1. It queries highly standardized DOM identifiers (`h1`, `article p`, `<p>`, `<span>`).
2. Deduplication and heavy filtering prevent extraction of common UI chrome text (e.g., "Like," "Share," "Privacy Policy", "Log in").
3. A "Nuclear Fallback" splits the `document.body.innerText` natively into block chunks in a worst-case scenario.

## 4. Quality Validation

Before passing expensive queries to the LLM backend:
- `content.js` aggregates word counts across scraped `bio`, `intro`, `posts`, and `comments`. 
- If word counts are functionally empty (0 words), the extension halts and shows a UI error prompting the user to scroll to a proper profile.
- It updates the loading text and begins constructing an analysis message to hand off to the Service Worker.

## 5. Background Pipeline (`background.js`)

`content.js` passes the scraped payload object downstream using `chrome.runtime.sendMessage({ type: 'ANALYZE', payload: ... })` to `background.js`.

### Dual Verification Strategy
The service worker uses `doubleCheckAnalysis()` to cross-verify AI evaluations. 
1. The background script fires off **two parallel API calls** asynchronously using configured API endpoints (OpenAI, Anthropic, Ollama, etc.) with the `providers.js` adapter.
2. The primary call executes the standard prompt.
3. The secondary call executes a "Verification Prompt" instructing the AI to be intensely skeptical and second-guess instinctual dimensions based on the same payload.
4. If the MBTI outputs from both align, the accuracy score is strongly boosted (+10). If they conflict, the confidence diverges (-15).

### Confidence Calibration
Confidence is mathematically penalized or uplifted based on concrete physical logic:
- **Length Adjusters:** Penalizes brevity (<150 words) heavily. Rewards length (>1000 words).
- **Format Adjusters:** Heavily rewards profiles that feature >5 comments/replies, as unstructured engagement breeds authenticity.
- **Uncertainty Traps:** It analyzes raw quantitative values given by the LLM on specific dimension splits. If an array leans `[55, 45]`, it subtracts confidence.

### Repeat Interactions & Cache Layer
Using `mergeAndCache()`, the background worker checks `chrome.storage.local`. If the user has scraped this page previously:
- It averages out the newly generated dimension metrics against older weights.
- It provides a cache note referencing previous run totals to further uplift raw trust confidence in the result.

## 6. Output & Display Layer (`ui/overlay.js`)

When `background.js` responds gracefully, the flow concludes.
1. `content.js` injects `showOverlay()` functionality provided by `overlay.js`.
2. The system triggers a highly stylized fixed modal layered on top of the DOM.
3. The model populates results (MBTI, Persona Type, Analytical Breakdown per dimension, Verification notes, and Data Quality).
4. Results are simultaneously persisted silently under `handleSaveHistory()` inside the popup's "History" ledger.
