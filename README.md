# Job Assist NLP

A Chrome extension that analyzes LinkedIn job postings and matches them against your resume using client-side NLP.

## Features

- **Skill Extraction** — Parses job descriptions to identify required technical skills using NLP tokenization and a curated skill dictionary.
- **Weighted Matching** — Assigns priority weights (must-have vs. nice-to-have) to job skills and scores your resume against them.
- **Experience Detection** — Extracts years-of-experience requirements from free-form text using pattern matching.
- **Responsibility Parsing** — Pulls out key responsibilities from bullet points and action-oriented sentences.
- **Resume Upload** — Supports PDF and plain text resume uploads, stored locally via `chrome.storage`.
- **Sidebar UI** — Renders results in a non-intrusive sidebar overlay on LinkedIn job pages.

## Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/<your-username>/job-assist-nlp.git
   ```
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the cloned project folder.
5. Navigate to any LinkedIn job posting — the extension is now active.

## Usage

1. Click the extension icon in the Chrome toolbar.
2. Upload your resume (PDF or TXT) using the popup.
3. Click **Open Job Assistant** to inject the sidebar into the LinkedIn page.
4. Click **Analyze Job** in the sidebar to see:
   - Required experience
   - Extracted skills
   - Match score with matched/missing skill breakdown
   - Key responsibilities

## Screenshots

| Popup | Sidebar |
|-------|---------|
| ![Popup](assets/screenshots/popup.png) | ![Sidebar](assets/screenshots/sidebar.png) |

> Replace the placeholder images above with actual screenshots.

## Project Structure

```
job-assist-nlp/
├── assets/
│   ├── icons/              # Extension icons (16, 48, 128px)
│   └── screenshots/        # README screenshots
├── lib/                    # Vendored third-party libraries
│   ├── compromise.min.js   # NLP library (compromise.js)
│   ├── pdf.min.js          # PDF parser (pdf.js)
│   └── pdf.worker.min.js   # pdf.js web worker
├── content.js              # Content script — NLP pipeline, matching, sidebar UI
├── popup.html              # Extension popup markup
├── popup.js                # Popup logic — resume upload, sidebar trigger
├── manifest.json           # Chrome Extension Manifest V3
├── .gitignore
├── LICENSE
└── README.md
```

## How It Works

1. **Tokenization**: Job description text is normalized, tokenized via [compromise.js](https://github.com/spencermountain/compromise), and filtered through stopword lists.
2. **Skill Detection**: Tokens are matched against a curated set of ~120 technical skills, with synonym mapping (e.g., "node js" → "nodejs").
3. **Weight Classification**: Each line of the job description is classified as high/medium/low priority based on phrases like "must have" or "good to have".
4. **Resume Matching**: Resume skills are extracted the same way and compared against the weighted job skills to produce a percentage score.

## Dependencies

All dependencies are vendored in `lib/` — no build step or package manager required.

| Library | Version | Purpose |
|---------|---------|---------|
| [compromise](https://github.com/spencermountain/compromise) | — | Client-side NLP tokenization |
| [pdf.js](https://github.com/nicbarker/pdf.js) | — | PDF text extraction |

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
