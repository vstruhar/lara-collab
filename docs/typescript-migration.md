# Frontend TypeScript migration

The migration preserves Laravel responses, routes and UI behavior. It covers the React application, frontend tests and Vite configuration. Ziggy's generated route snapshot and third-party assets stay untouched.

1. Replace the editor-only JavaScript configuration with a strict, no-emit TypeScript project. Keep the existing alias and set up ESLint. Run type checking before Vite builds.
2. Move both Vite entry references and the Inertia page and modal resolvers to TSX. Convert the application, utilities and Vite configuration.
3. Type shared Inertia props and browser integrations, then forms, stores, components and page-specific responses. Distinguish saved records from editable values.
4. Convert the Node test suite and its Vite loader. Keep the existing test cases and update the documented commands.
5. Verify strict type checking, lint, all frontend tests and a production build. Check the manifest and dynamic imports for stale paths.

The baseline was 89 passing frontend tests and four React hook warnings.

## Checks

Run `npm test`, `npm run lint` and `npm run build`. See the [build decision](adr/0001-frontend-type-checking.md) for why a type error in a test also fails the build. The [glossary](../GLOSSARY.md) covers the task and billing terms used in the shared types.

Laravel supplies page names at runtime. When adding a page, match the name passed to `Inertia::render` to the path below `resources/js/pages`. The modal loader also looks for the filename `Form.tsx`.
