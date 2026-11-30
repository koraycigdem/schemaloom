# SchemaLoom

A visual database designer that runs entirely in your browser. Draw tables and
relations on a canvas and get ready-to-run SQL for PostgreSQL, MySQL and SQL Server.

No backend, no account: your schema is saved in your own browser.

**[Open the live demo](https://schemaloom.vercel.app)** | [Türkçe README](README.tr.md) | [Architecture notes (Turkish)](docs/MIMARI.md)

![SchemaLoom demo: a many-to-many relation becomes a junction table, the SQL switches between databases, an imported script is checked and fixed](docs/demo.gif)

## Features

- **Visual ER editor.** Add tables, define columns (name, type, primary key,
  NOT NULL, UNIQUE, auto-increment, default value) and drag tables around.
- **Relations.** Drag from one column to another to create a one-to-one,
  one-to-many or many-to-many relation, drawn in crow's foot notation.
- **Junction tables.** For a many-to-many relation SchemaLoom offers to build
  the junction table, with its composite primary key and both foreign keys.
- **SQL for three databases.** `CREATE TABLE`, foreign keys and indexes for
  PostgreSQL, MySQL and SQL Server, with syntax highlighting, copy and `.sql` download.
- **SQL import.** Paste a `CREATE TABLE` script or open a `.sql` file and get
  the diagram, laid out automatically. Reads real-world dumps: `pg_dump`,
  `mysqldump` and SQL Server Management Studio scripts, foreign keys and
  indexes included. The dialect is detected from the script; anything that
  is skipped or approximated (an `ENUM`, say) is listed after the import.
- **Projects as files.** Save and open `.schemaloom.json` files. Opened files
  are validated, and broken references are repaired instead of crashing the editor.
- **Image export.** PNG for slides and documents; SVG drawn as real shapes and
  text, so it stays small and editable in Figma, Illustrator or Inkscape.
- **Design checks.** The schema is reviewed as you edit, in four groups:
  - *Integrity:* missing primary keys, foreign keys that reference
    non-unique columns or a different type, duplicate names, many-to-many
    relations without a junction table.
  - *Performance:* foreign keys without an index.
  - *Naming:* mixed casing styles, mixed singular and plural table names,
    reserved words, names that need quoting.
  - *Normalization hints:* repeating groups like `phone1, phone2` and
    comma-separated lists (1NF), columns that depend on part of a composite
    key (2NF) or on another foreign key (3NF).

  Clicking an issue pans to the table and highlights the columns involved,
  explains why it matters, and offers a one-click fix where there is a safe one.
- **Describe a system in plain language.** Type "a library lending
  system" and Claude proposes the tables, keys and relations, with a short
  note on the design decisions. It can also extend the current schema ("let
  students review courses"). Uses your own Claude API key, which is stored
  only in your browser; without a key the feature stays off and nothing
  else changes.
- **Tidy up.** One click re-arranges all tables so lines cross as little as possible.
- **Examples.** A library, an online shop and a school, each passing every
  design check, one click away from the File menu or the empty canvas.
- **Works on tablets.** The side panel folds away, and connection points
  stay visible on touch screens, where there is no hover.
- **Undo and redo**, autosave to `localStorage`, light and dark themes.
- **Translation-safe.** When the browser translates the page, menus and
  explanations are translated but table names, column names, types and SQL
  are left alone.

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
| SQL parsing | [node-sql-parser](https://github.com/taozhi8833998/node-sql-parser) | Grammars for PostgreSQL and MySQL in one API; loaded only when you import |
| Auto layout | [dagre](https://github.com/dagrejs/dagre) | Layered graph layout: parents left of children, few crossings |
| Validation | zod (`zod/mini`) | Checks files and saved data at runtime; the mini build keeps the bundle small |
| Tests | Vitest | Same config as Vite; runs the core logic in plain Node |

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo |
| Ctrl+S | Save the project as a `.schemaloom.json` file |
| Delete or Backspace | Delete the selected table or relation |
| Ctrl+Enter | Generate, in the "Describe a system" dialog |

On macOS, use Cmd instead of Ctrl.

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
│   ├── model/            Schema types, pure editing operations, runtime validation
│   ├── sql/generator/    Shared generator + one file per SQL dialect
│   ├── sql/parser/       SQL import: lexer, T-SQL translation, AST -> Schema
│   ├── lint/             Design checks: one pure function per rule
│   ├── ai/               Claude API client, prompt, proposal -> schema
│   ├── layout/           Automatic layout and shared table geometry
│   ├── export/           Schema -> standalone SVG drawing
│   └── io/               The .schemaloom.json file format
├── store/                Zustand stores: the schema (with undo) and UI state
├── components/
│   ├── canvas/           Table nodes, relation edges, the canvas
│   ├── panels/           Table editor, relation editor, SQL panel
│   ├── dialogs/          New relation and SQL import dialogs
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
4. **Round-trip testing.** Import is tested by generating SQL from a schema,
   importing it and generating again: for every dialect the two scripts must
   be identical. One test covers both halves and catches anything lost on the way.
5. **Checks as pure functions.** Each design rule is a function
   `(schema) => Issue[]`, listed in one registry. A rule is added by writing
   one function and its tests; the panel, the badges on tables and the
   quick fixes pick it up without changes.
6. **The AI suggests, the app decides.** Claude returns a proposal through a
   strict tool schema (tables and columns by name, every field required),
   which is validated and then converted by ordinary code: references are
   checked, foreign key types aligned, indexes added. The result passes the
   same design checks as hand-made schemas, and the conversion is unit
   tested without any network calls.
7. **Working around a library gap.** node-sql-parser's SQL Server grammar
   cannot read foreign keys at all. Instead of dropping SQL Server import,
   a small token-aware translator (`tsql.ts`) rewrites the few T-SQL
   differences (brackets, `IDENTITY`, `NVARCHAR`...) and reuses the
   PostgreSQL grammar. Because only one adapter file talks to the library,
   the workaround stays contained.

A longer write-up in Turkish is in [docs/MIMARI.md](docs/MIMARI.md).

## Roadmap

All planned features are done (v1.0):

- [x] Visual editor and SQL generation for three dialects
- [x] Import: paste `CREATE TABLE` SQL and get the diagram
- [x] JSON import/export, PNG and SVG export
- [x] Design checks: missing primary keys, unindexed foreign keys, naming, normalization hints
- [x] Describe a system in plain language and get a schema (Claude API, bring your own key)
- [x] Example gallery (library, e-commerce, school), tablet layout

Ideas for later:

- Export migration scripts (`ALTER TABLE`) between two versions of a schema
- `CHECK` constraints and enum types in the model
- Real-time collaboration on one diagram

## Privacy and the API key

The plain-language feature calls the Claude Messages API directly from your
browser with a key you provide. The key is kept in `localStorage` under its
own entry: it is never part of a saved project file, never sent anywhere but
`api.anthropic.com`, and can be removed from the dialog at any time.
Browser-stored keys can be read by scripts on the same page, which is why
the API requires an explicit opt-in header for this. For a personal key in
a static site with no third-party scripts, that is an acceptable trade-off;
a team deployment should route requests through a small server instead.

The client is covered by tests that stand in for the API (success, every
error status, refusal, truncation, cancellation, a reply without a schema),
and the full dialog flow was exercised in a browser against an intercepted
API. Calls against the live API need a key and are not part of the test suite.

## License

[MIT](LICENSE)
