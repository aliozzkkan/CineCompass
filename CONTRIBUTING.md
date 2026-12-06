# Contributing to CineCompass

Thanks for your interest in improving CineCompass! Bug reports, translation fixes, new discovery themes and code contributions are all welcome.

## Reporting bugs and ideas

- Search [existing issues](https://github.com/aliozzkkan/CineCompass/issues) first.
- For bugs, describe what you expected, what happened, your browser and the selected language (EN/TR). Screenshots help.
- Never paste API keys or personal data into an issue.

## Development setup

1. Fork and clone the repository.
2. Copy `config.local.example.js` to `config.local.js` and add a TMDb API key (see the [README](README.md#getting-started)).
3. Serve the folder with any static server, e.g. `npx serve .`.
4. Run the unit tests with `npm test` (Node.js 20+).

There is no bundler or framework: edit the files and reload the page.

## Pull requests

1. Create a branch from `main`.
2. Keep changes focused; one topic per pull request.
3. Run `npm test` and make sure it passes.
4. If you change user-facing text, provide **both** Turkish and English versions (via `ui('Türkçe', 'English')` or the translation maps in `app.js`).
5. If you change cached files (`app.js`, `style.css`, `recommendation-engine.js`), bump the `?v=` query strings and the `CACHE_NAME` in `sw.js` so users receive the update, and update the matching assertions in `tests/discovery.test.mjs`.
6. Describe what changed and why in the pull request.

## Code style

- Vanilla JavaScript (ES modules), 4-space indentation, single quotes.
- Escape any data coming from APIs or users before inserting it into HTML.
- Do not commit `*.local.js` files or any secrets.

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
