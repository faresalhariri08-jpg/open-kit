# Adding a tool

1. Give the tool a stable, lowercase hyphenated ID. Add its category, icon, English and Arabic name, description and steps, and search keywords to `src/registry.ts`. Use descriptions specific to that tool.
2. Implement the view with the `Props` locale type and the shared controls in `src/tools/ui.tsx`. Use proper labels, directional text handling, explicit limits, keyboard-operable controls and localized errors. Add an icon mapping to `src/icons.ts` if needed.
3. Add a lazy import to the typed component map in `src/tools/components.ts`. The registry drives the route, category directory, search, SEO, language alternatives and sitemap automatically.
4. Put pure processing in a tested module. For expensive work, add an operation to the typed Worker protocol, transfer large byte buffers instead of cloning them, and lazy-load large engines. Keep tool inputs out of browser persistence and network calls.
5. Add success, invalid-input and boundary tests. Update launch counts in docs and the build coverage tests when the total changes. Run type checking, both test suites and a production build. In a browser, exercise the direct English/Arabic links and at least one representative input and download.

For 100–200 tools, continue splitting UI and engines into lazy chunks and keep metadata centralized. Add focused tests for each processing engine. Related results currently prioritize tools in the same category and fill any remaining slots from the registry.
