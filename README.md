# SimplicityHL extension for VSCode

VSCode extension that provides syntax highlighting for the [SimplicityHL][1] programming language.

[Simplicity][2] is a typed, combinator-based, functional language without loops or recursion, developed to be an alternative to Bitcoin script that is formally specified, and can be statically analyzed with upper bounds on computation resources prior to execution.

SimplicityHL is a high-level language for writing Simplicity smart contracts. SimplicityHL looks and feels like [Rust][3], but is compiled to Simplicity bytecode. Developers write SimplicityHL transactions, which Bitcoin/Liquid nodes verify with the Simplicity script interpreter.

## Features

- Syntax highlighting and snippets for `.simf`, `.wit` and `.args` files
- Syntax highlighting, bracket matching, and comment toggling for raw [Simplicity][2] `.simpl` files, with a dedicated file icon (LSP features are not available for `.simpl` yet)
- Compiler diagnostics, completion, hover, signature help, symbols, references, and go to definition
- Elements, Bitcoin, and the unstable features turned on in `Simplex.toml`
- Formatting with [simfmt][5], the formatter behind `simplex fmt`

The extension runs the [SimplicityHL language server][4]: install it with `cargo install simplicityhl-lsp`, or click **Install** when the extension asks. It provides language intelligence:

- Error diagnostics
![diagnostics][6]

- Completion of user-defined functions, imported items, built-ins, and jets
![completion][7]

- Formatting of SimplicityHL code
![formatting][8]

## Formatting

The language server formats `.simf` files with the same `simfmt` that `simplex fmt` runs, so editor formatting and `simplex fmt --check` give the same result. Install it with `simplexup`. The extension sets itself as the default formatter for SimplicityHL, so **Format Document** and `editor.formatOnSave` work without extra setup. The nearest `simfmt.toml` applies.

To use a different `simfmt` binary, set `simplicityhl.formatter.path` in your user settings. Formatting requires `simplicityhl-lsp` 0.9.1 or newer.

## Target chain

Files are checked for Elements by default. In a Simplex project, `[project] target` in `Simplex.toml` decides. For a `.simf` file outside a project, set `simplicityhl.target` to `elements`, `bitcoin`, or `core` (Core jets only, without transaction introspection).

## Unstable features

Imports, enums, and `raw_hash` follow `[build] unstable_features` in `Simplex.toml`, the same as `simplex build`. Outside a Simplex project, they're all on for editor checks (`simc` still needs `-Z`, like `simc -Z enums main.simf`).

The target and unstable features need `simplicityhl-lsp` 0.11.0 or newer.

## Building

The extension doesn't build programs: run `simplex build` or `simc` in the terminal. To build with `Cmd+Shift+B`, add a task:

```json
// .vscode/tasks.json
{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "simplex build",
      "type": "shell",
      "command": "simplex build",
      "group": "build"
    }
  ]
}
```

For local extension development, `simplicityhl.server.path` can point to a locally built `simplicityhl-lsp` binary.

### Development

To install the extension manually or hack on the source code see [development.md][9]

[1]: https://github.com/BlockstreamResearch/SimplicityHL
[2]: https://github.com/BlockstreamResearch/simplicity
[3]: https://www.rust-lang.org
[4]: https://github.com/BlockstreamResearch/simplicityhl-lsp
[5]: https://github.com/BlockstreamResearch/simfmt
[6]: https://raw.githubusercontent.com/BlockstreamResearch/simplicityhl-vscode/master/assets/error_diagnostic.gif
[7]: https://raw.githubusercontent.com/BlockstreamResearch/simplicityhl-vscode/master/assets/completion.gif
[8]: https://raw.githubusercontent.com/BlockstreamResearch/simplicityhl-vscode/master/assets/formatting.gif
[9]: https://raw.githubusercontent.com/BlockstreamResearch/simplicityhl-vscode/master/docs/development.md

## License

Licensed under either of

- Apache License, Version 2.0 ([LICENSE-APACHE](./LICENSE-APACHE))
- MIT license ([LICENSE-MIT](./LICENSE-MIT))

at your option.

Unless you explicitly state otherwise, any contribution intentionally submitted
for inclusion in this project by you, as defined in the Apache-2.0 license,
shall be dual licensed as above, without any additional terms or conditions.
