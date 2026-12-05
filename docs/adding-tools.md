# Adding a tool

1. Find the catalog entry in `src/expansion/catalog.json`. Existing launch routes that cover catalog entries are mapped in `src/expansion/core-coverage.ts`.
2. Add an operation to the matching group in `src/expansion/`. Supply the catalog number, Arabic title, localized field labels, implementation, and an example with an independently known expected result. Give specific descriptions for format, compatibility, or processing limits when they affect the outcome.
3. Use the shared inputs and results in `src/expansion/model.ts`. Check size, format, dimensions, and other constraints before expensive work. Put large binary or user-pattern work in a Worker. Keep user inputs in memory and prevent downloads from containing active or unintended content.
4. Use `prepare` to supply fixture files and `verify` to check generated content beyond the result summary. Use deterministic fixtures. For cryptographic randomness, verify output format and meaningful invariants.
5. For a group that exports a generated `catalog`, edit its source definitions. Run `npm run catalog:generate` to sync those entries and update `src/expansion/metadata.json`. Update the catalog count in the generator and test when the total grows. The generated registry creates the English and Arabic routes, directory search, related links, metadata and sitemap.
6. Run `npm run check`, `npm test`, `npm run build` and `npm run test:dist`. Exercise the tool from its normal UI entry point and confirm any file download in a browser.

Use `npm run catalog:status -- --list-pending` to see catalog ideas that still need an implementation. An entry in the source catalog alone does not create a public tool route.
