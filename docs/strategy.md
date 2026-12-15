# Strategy

Two repos, one chain: **SimplicityHL knows → the LSP shows → the extension shows what the LSP sends.**

| Layer | Owns |
| --- | --- |
| [SimplicityHL](https://github.com/BlockstreamResearch/SimplicityHL), [smplx](https://github.com/BlockstreamResearch/smplx) | Every rule: errors, fixes, cost, file formats, project config |
| [simplicityhl-lsp](https://github.com/BlockstreamResearch/simplicityhl-lsp) | Translating the compiler's answers into the protocol |
| simplicityhl-vscode | What the protocol can't carry: language ids, file associations, TextMate grammars, finding/launching the LSP, telling the user what's missing |

## Goal

Install the toolchain with `simplexup` and the LSP with `cargo install simplicityhl-lsp`, install the
extension, open a `.simf` file, and everything works. If something is missing or too old, the extension
says exactly what and the command that fixes it.

- The user sees when the LSP is missing or outdated, with the command that installs it. The same for `simplexup`.
- The code is highlighted immediately, even before the server starts or when it's missing.

## Target architecture

**The toolchain and the LSP decide, the extension shows.**
Compiling and building happen in the terminal; the editor doesn't run them.
The extension uses one tool: the LSP, installed by the user.

Rejected:

1. **Fat extension**: the extension decides things, like the `-Z` flags in `args.ts` and the `^Error:`
   problem matcher. It drifts from the compiler, and other editors never get it.
2. **Extension as an IDE** (rust-analyzer style): compile, build and test buttons, a `simplex` task provider. Reconsider only if users ask.

The price: no compile button, the extension can't work around a missing LSP feature itself, and the
LSP's compiler version can differ from `simplex`'s.

## Compatibility

Check a minimum LSP version, never a maximum.
