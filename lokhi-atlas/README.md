# lokhi-atlas

Internal atlas for Lokhi. The home page is the loop diagram (`atlas-loop.html`); each block will get
sub pages. Problem cards live in `src/content/problems/` and are validated by `npm run check`.

```sh
npm install
npm run dev          # http://localhost:4321/lokhi-atlas/ and /user-journey/
npm run check        # validate cards and types
npm run new:problem -- <slug> --category budgeting
```

See [CLAUDE.md](CLAUDE.md) for the content model, rules and layout.
