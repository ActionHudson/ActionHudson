# ActionHudson

A modern React application built with Vite, Mantine UI, and a fantasy-themed atomic design architecture.

## Architecture

This project uses a fantasy-themed atomic design methodology that organizes components into a hierarchical structure inspired by magical elements.

### Traditional Atomic Design vs Our Approach

**Traditional Atomic Design:**

- **Atoms**: Basic building blocks (buttons, inputs, labels)
- **Molecules**: Simple combinations of atoms (search form, card)
- **Organisms**: Complex combinations (header, product grid)
- **Templates**: Page layouts without content
- **Pages**: Specific instances with real content

**Our Fantasy-Themed Structure:**

```
src/Codex/
├── ArcaneThreads/    # Design tokens (colors, spacing, typography)
├── Runes/            # Atoms - Basic UI elements (Button, Text, Title)
├── Sigils/           # Molecules - Simple component combinations
├── Enchantments/     # Organisms - Complex feature components
├── Grimoires/        # Templates - Layout components
└── Invocations/      # Pages - Complete page implementations
```

### Why This Approach

- **Clear Hierarchy**: Each level builds upon the previous, ensuring consistent component composition.
- **Reusability**: Lower-level components can be reused across higher-level components.
- **Maintainability**: Changes to base components automatically propagate upward.
- **Scalability**: Easy to add new components at the appropriate level.
- **Design System**: ArcaneThreads provides consistent design tokens across all components.

## Getting Started

### Prerequisites

- Node.js 20+
- npm

### Setup

```bash
git clone <repository-url>
cd ActionHudson
npm install --legacy-peer-deps
npm run dev-db
```

The site runs at `http://localhost:3000` and the mock API (json-server, data in `db.json`) at `http://localhost:5000`.

### Local development

There is no PHP locally. Vite stands in for the `aether/` endpoints:

- `manifest`, `scry`, `aether`, `inscribe` and `update` are proxied to json-server (see `vite.config.js`).
- `login`, `check_auth`, `logout` and `save_recipe` are handled by `dev/aetherMock.js`.
  Any username in `db.json`'s `users` table signs in, with any password, as admin.
  Uploaded recipe images are saved to `public/data/recipeImages/` (not committed).

## Scripts

- `npm run dev`: Vite only.
- `npm run dev-db`: Vite and the json-server mock API.
- `npm run dev:host` / `npm run dev-db:host`: the same, reachable from other devices on the network.
- `npm run build`: production build into `dist/`.
- `npm run preview`: serve the production build.
- `npm test` / `npm run test:run`: Vitest (watch / once).
- `npm run lint` / `npm run lint:fix`: ESLint.
- `npm run storybook`: Storybook on port 6006.

## Backend (`aether/`)

PHP endpoints talking to MySQL. `config.php` (not in git) sits one level above `aether/` on the server.

- `manifest.php?table=x`: all rows of a table.
- `scry.php?table=x&id=y`: one row.
- `save_recipe.php`: add or edit a recipe with an optional image. Logged-in users only.
- `aether.php`: generic insert/update for the AetherEditor page. Admins only.
- `inscribe.php` / `update.php`: generic insert / update. Logged-in users only.
- `login.php`, `check_auth.php`, `logout.php`: sessions are stored in the `user_sessions` table.
- `ward.php`: shared helpers (database connection, login checks, errors).

Set `'debug' => true` in `config.php` to see full server error messages while fixing a problem.

Database changes live in `database/` and are run by hand on the live database.

## Tech Stack

- React 19, Vite, React Router
- Mantine 9, mantine-datatable, Tabler icons (only those listed in `src/Codex/Runes/Icon/icons.js` are bundled)
- PHP and MySQL on IONOS; json-server for local development
- Vitest, React Testing Library, Storybook, ESLint

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the site, copies `aether/` into the build and uploads it to IONOS over SFTP. Files on the server that are not in the build (such as `config.php` and uploaded images) are left alone.

## License

This project is licensed under the MIT License.
