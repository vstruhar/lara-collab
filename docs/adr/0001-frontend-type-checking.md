# Check the entire frontend before bundling

LaraCollab ships a React app whose page names come from Laravel. Vite transpiles TypeScript without checking it, so production builds run strict TypeScript checks first. Including the Node tests and Vite configuration makes incompatible changes visible during deployment, at the cost of requiring the frontend development dependencies in the build environment.
