# Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ) — Project Guidelines

Moje Magne is a Konkani Catholic devotional website and companion to the Android app. It brings the Holy Bible, Prayer Book, and Hymns Book together in one responsive reading experience.

- **Current version:** v7
- **Tech stack:** Static HTML, CSS, and JavaScript with local image assets (`index.html`, SVG illustrations, `icon.png`). No backend or database is required for core features.

## Existing Features

- **Holy Bible:** browse books, chapters, and verses.
- **Prayer Book:** browse prayer categories and individual prayers.
- **Hymns Book:** browse and search hymns by title, type, and number.
- **Homepage:** daily Scripture with an "Another verse" button.
- **Reading controls:** light/dark mode and text-size adjustment.
- **Android APK download:** button linked to the GitHub release.
- **About section:** centered credits, developer portfolio, and issue link.

## Design

- Navy blue and gold devotional branding.
- Praying-hands app logo and favicon (`icon.png`).
- Full-screen animated logo intro with a skip option.
- Devotional illustrations and animated transitions.
- Responsive layouts for phones, tablets, and desktops.
- Reduced-motion support (`prefers-reduced-motion`).

## Important Requirements

- Always use the exact name **Moje Magne (ಮ್ಹಜೆ ಮಾಗ್ಣೆಂ)**.
- Preserve all original Konkani text, hymn lyrics, formatting, metadata, and other stored content.
- Keep hymns in their original app order. **Do not sort alphabetically.**
- Preserve case-insensitive hymn search and equivalent number formats: `A1`, `A.1`, `A-1`, `A01`, `A.01`, and `A-01`.
- Keep the existing About credits, external links, and APK download link intact.
- Keep About section text centered.
- Avoid unnecessary changes to unrelated functionality.

## Local Preview & Verification

```powershell
cd "D:\web by ash\Moje-Magne-Website"
py -m http.server 8000
```

Open `http://localhost:8000`.

- Before making changes, inspect the existing implementation first.
- Run relevant tests (e.g., `node hymn-tests.cjs` when touching hymn search or ordering).
- Verify layouts on both mobile and desktop viewports after UI changes.
