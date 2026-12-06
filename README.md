<p align="center">
  <img src="docs/banner.png" alt="CineCompass" width="720">
</p>

<p align="center">
  <strong>Find exactly the movie you are in the mood for.</strong><br>
  An open-source movie discovery app with deep subgenre filters, explainable personal recommendations and a bilingual (English / Turkish) interface.
</p>

<p align="center">
  <a href="https://cinecompass.appnor.io/"><strong>Live demo</strong></a> ·
  <a href="https://aliozzkkan.github.io/CineCompass/">GitHub Pages mirror</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-ffb43b.svg"></a>
  <a href="https://github.com/aliozzkkan/CineCompass/actions/workflows/deploy-pages.yml"><img alt="Deploy" src="https://github.com/aliozzkkan/CineCompass/actions/workflows/deploy-pages.yml/badge.svg"></a>
  <img alt="No build step" src="https://img.shields.io/badge/build-none-071019.svg">
</p>

---

## Features

- **Deep discovery** — 10 main categories and 94 themes. Narrow results from psychological horror to folk horror, from time travel to cyberpunk, political espionage or space opera.
- **Taste profile** — pick 3–12 subgenres; high ratings count as positive signals, low ratings as negative ones, and recently viewed titles are shown less often.
- **Hybrid recommendation engine** — combines TMDb recommendations with your taste profile, ratings, watchlist, viewing history, content similarity and diversity rules.
- **Explainable picks** — every card tells you which of your preferences it matched.
- **Hidden gems** — high-match, well-rated films that are less widely known.
- **Rich movie pages** — cast and crew, keywords, TMDb reviews and lists, trailers, collections, similar films, IMDb / Rotten Tomatoes / Metacritic ratings (optional) and streaming availability for your region.
- **Accounts and sync** — sign up with Appwrite Auth; watchlist, ratings, history, custom lists and taste profile follow you across devices.
- **Bilingual UI** — English and Turkish. The language follows your browser on first visit and can be switched any time; movie data and streaming regions (US / TR) switch with it.
- **Installable PWA** — add it to your home screen or desktop with offline caching.
- **Zero build step** — plain HTML, CSS and ES modules.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, vanilla CSS, JavaScript (ES modules) |
| Movie data | [The Movie Database (TMDb) API](https://developer.themoviedb.org/) |
| Extra ratings (optional) | [OMDb API](https://www.omdbapi.com/) |
| Streaming availability | [JustWatch](https://www.justwatch.com/) data via TMDb |
| Auth & user data (optional) | [Appwrite Cloud](https://appwrite.io/) |
| Hosting | GitHub Pages via GitHub Actions |

## Getting started

### Requirements

- A free [TMDb API key](https://www.themoviedb.org/settings/api)
- Any static file server (for example `npx serve`, `python3 -m http.server` or VS Code Live Server)
- Node.js 20+ only if you want to run the tests or the production build

### Run locally

```bash
git clone https://github.com/aliozzkkan/CineCompass.git
cd CineCompass
cp config.local.example.js config.local.js
```

Open `config.local.js` and add your TMDb key:

```js
window.CINECOMPASS_CONFIG = {
    tmdbApiKey: 'YOUR_TMDB_API_KEY'
};
```

Then serve the folder and open it in your browser:

```bash
npx serve .
```

All `*.local.js` files are ignored by Git, so your keys stay on your machine.

### Optional: IMDb, Rotten Tomatoes and Metacritic ratings

```bash
cp ratings.local.example.js ratings.local.js
```

Add a free [OMDb API key](https://www.omdbapi.com/apikey.aspx) to `ratings.local.js`.

### Optional: accounts, sync and comments (Appwrite)

Without Appwrite the app still works for browsing and discovery; sign-in, cloud sync and comments are disabled.

1. Create a free project on [Appwrite Cloud](https://cloud.appwrite.io/).
2. Add a **Web** platform and register the hostnames you use (`localhost`, `127.0.0.1` and your production host, e.g. `<user>.github.io`).
3. Copy the example config and fill in your endpoint and project ID:

    ```bash
    cp appwrite.local.example.js appwrite.local.js
    ```

    ```js
    window.CINECOMPASS_APPWRITE_CONFIG = {
        endpoint: 'https://YOUR_REGION.cloud.appwrite.io/v1',
        projectId: 'YOUR_PROJECT_ID',
        databaseId: 'filmoneri-db',
        userStatesTableId: 'user_statesuser_states',
        commentsTableId: 'comments'
    };
    ```

4. In the database, create two tables:
    - **User States** (`user_statesuser_states`): a required `data` column (Longtext).
    - **Comments** (`comments`): required `movieId` (Integer), `author` (Text) and `text` (Text) columns.
5. Enable **Row Security** on both tables and grant **Create** to verified users.

Watchlist, ratings, history, taste profile and custom lists are stored in a single private row per user; comments are stored as separate, publicly readable rows. Existing on-device data is migrated on the first verified sign-in.

> The Appwrite project ID is a public client identifier. Never put an Appwrite API key or any server secret in these files.

## Tests

```bash
npm test                                         # unit tests (categories, discovery, ranking)
TMDB_API_KEY="your-key" npm run test:integration # real TMDb / OMDb requests
npm run test:all                                 # everything
```

## Deploying your own copy to GitHub Pages

Every push to `main` runs the tests, builds a `dist/` folder and publishes it with GitHub Actions ([`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)).

1. Fork the repository.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. In **Settings → Secrets and variables → Actions**, add these repository secrets:

    | Secret | Required |
    | --- | --- |
    | `TMDB_API_KEY` | yes |
    | `OMDB_API_KEY` | no |
    | `APPWRITE_ENDPOINT` | yes |
    | `APPWRITE_PROJECT_ID` | yes |
    | `APPWRITE_DATABASE_ID` | yes |
    | `APPWRITE_USER_STATES_TABLE_ID` | yes |
    | `APPWRITE_COMMENTS_TABLE_ID` | yes |

4. Push to `main` (or run the workflow manually). Your site will be available at `https://<user>.github.io/<repo>/`.

To use a custom domain, add a `CNAME` file containing your domain to the repository root, include it in the `files` list of `scripts/build-production.mjs`, and point your DNS `CNAME` record to `<user>.github.io`.

> **Note:** TMDb and OMDb keys used by a static site are visible in the browser. Use keys meant for client-side use and never add private server credentials to this project.

## Project structure

```
├── index.html                 # App shell
├── style.css                  # All styles
├── app.js                     # UI, discovery, TMDb requests, i18n
├── recommendation-engine.js   # Hybrid ranking and explanations
├── appwrite-service.js        # Auth, user state and comments
├── sw.js                      # Service worker (offline cache)
├── manifest.json              # PWA manifest
├── assets/                    # Logo and icons
├── scripts/build-production.mjs
├── tests/                     # node:test unit and integration tests
└── docs/                      # Banner and design references
```

### Adding or improving translations

UI strings live in `app.js`. Static HTML text is translated through the `STATIC_EN_TRANSLATIONS` and `ATTRIBUTE_EN_TRANSLATIONS` maps, and dynamic text uses the `ui('Türkçe', 'English')` helper. Pull requests that polish wording are very welcome.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening an issue or pull request.

## License

CineCompass is released under the [MIT License](LICENSE).

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Movie metadata and images are provided by [The Movie Database](https://www.themoviedb.org/) and are subject to its terms of use. Streaming availability data is provided by [JustWatch](https://www.justwatch.com/) through TMDb. Extra ratings are provided by the [OMDb API](https://www.omdbapi.com/).

