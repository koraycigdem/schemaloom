# SchemaLoom

A visual database designer that runs entirely in your browser. Draw tables and
relations on a canvas and get ready-to-run SQL for PostgreSQL, MySQL and SQL Server.

No backend, no account: your schema is saved in your own browser.

![SchemaLoom demo: drawing a many-to-many relation and switching SQL dialects](docs/demo.gif)

**Live demo:** _link goes here after the first Vercel deploy_ · [Türkçe README](README.tr.md)

## Features

Working today (v0.1):

- **Visual ER editor.** Add tables, define columns (name, type, primary key,
  NOT NULL, UNIQUE, auto-increment, default value) and drag tables around.
- **Relations.** Drag from one column to another to create a one-to-one,
  one-to-many or many-to-many relation, drawn in crow's foot notation.
- **Junction tables.** For a many-to-many relation SchemaLoom offers to build
  the junction table, with its composite primary key and both foreign keys.
- **SQL for three databases.** `CREATE TABLE`, foreign keys and indexes for
  PostgreSQL, MySQL and SQL Server, with syntax highlighting, copy and `.sql` download.
- **Undo and redo**, autosave to `localStorage`, light and dark themes.

Planned: see the [roadmap](#roadmap).

| Light | Dark |
| --- | --- |
| ![Light theme](docs/screenshot-light.png) | ![Dark theme](docs/screenshot-dark.png) |

## Tech stack

| Area | Choice | Why |
| --- | --- | --- |
| UI | React 19, TypeScript | Typed components; the schema model is shared by UI and logic |
| Build | Vite | Fast dev server, static output that deploys anywhere |
| Diagram | [React Flow](https://reactflow.dev) (`@xyflow/react`) | Pan, zoom, drag and connect out of the box |
| State | Zustand, zundo | A few lines instead of Redux boilerplate; undo/redo and persistence as middleware |
| Styling | Tailwind CSS 4 | Design tokens as CSS variables, so theming is one variable swap |
| Tests | Vitest | Same config as Vite; runs the core logic in plain Node |

## Getting started

Requires Node.js 20 or newer.

```bash
git clone https://github.com/koraycigdem/schemaloom.git
cd schemaloom
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm test` | Run the unit tests |
| `npm run lint` | Lint the code |
| `npm run build` | Type-check and build to `dist/` |

## Architecture

The schema is the single source of truth. The diagram and the SQL are both
derived from it and are never stored, so they cannot get out of sync.

```mermaid
flowchart LR
  UI[React components] -- "apply(operation)" --> Store[(Zustand store<br/>Schema)]
  Store --> Canvas[Diagram<br/>React Flow]
  Store --> Gen[SQL generator]
  Gen --> D1[PostgreSQL]
  Gen --> D2[MySQL]
  Gen --> D3[SQL Server]
  Store <--> LS[(localStorage)]
```

```
src/
├── core/                 Pure TypeScript. No React, fully unit tested.
│   ├── model/            Schema types and pure editing operations
│   └── sql/generator/    Shared generator + one file per SQL dialect
├── store/                Zustand stores: the schema (with undo) and UI state
├── components/
│   ├── canvas/           Table nodes, relation edges, the canvas
│   ├── panels/           Table editor, relation editor, SQL panel
│   ├── dialogs/          New relation dialog
│   └── ui/               Buttons, inputs and other small controls
└── examples/             Ready-made schemas
```

Three decisions shape the code:

1. **Pure core.** Every edit is a pure function `(schema) => schema` in
   `core/model/operations.ts`. The store only applies them. This makes the
   rules testable without a browser and makes undo/redo trivial.
2. **Dialects as strategies.** Everything that differs between databases
   (type names, quoting, auto-increment syntax) sits behind one `Dialect`
   interface. Adding a database means adding one file.
3. **Foreign keys after tables.** The generator emits all `CREATE TABLE`
   statements first and adds foreign keys with `ALTER TABLE`, so table order
   never matters and circular references work.

A longer write-up in Turkish is in [docs/MIMARI.md](docs/MIMARI.md).

## Roadmap

- [x] Visual editor and SQL generation for three dialects
- [ ] Import: paste `CREATE TABLE` SQL and get the diagram
- [ ] JSON import/export, PNG and SVG export
- [ ] Design checks: missing primary keys, unindexed foreign keys, naming, normalization hints
- [ ] Describe a system in plain language and get a schema (Claude API, bring your own key)
- [ ] Example gallery (library, e-commerce, school), tablet layout polish

## License

[MIT](LICENSE)
