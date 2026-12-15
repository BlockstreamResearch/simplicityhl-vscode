# SimplicityHL extension for VSCode

VSCode extension that provides syntax highlighting for the [SimplicityHL][1] programming language.

[Simplicity][2] is a typed, combinator-based, functional language without loops or recursion, developed to be an alternative to Bitcoin script that is formally specified, and can be statically analyzed with upper bounds on computation resources prior to execution.

SimplicityHL is a high-level language for writing Simplicity smart contracts. SimplicityHL looks and feels like [Rust][3], but is compiled to Simplicity bytecode. Developers write SimplicityHL transactions, which Bitcoin/Liquid nodes verify with the Simplicity script interpreter.

## Features

- Syntax highlighting and snippets for `.simf` and `.wit` files
- Syntax highlighting, bracket matching, and comment toggling for raw [Simplicity][2] `.simpl` files, with a dedicated file icon (LSP features are not available for `.simpl` yet)
- Compiler diagnostics, completion, hover, signature help, symbols, references, and go to definition
- Opt-in imports, enums, and `raw_hash` support in the language server and direct compiler commands
- Formatting with [simfmt][5], the formatter behind `simplex fmt`

The extension installs or connects to the [SimplicityHL language server][4], which provides language intelligence:

- Error diagnostics
![diagnostics][6]

- Completion of user-defined functions, imported items, built-ins, and jets
![completion][7]

- Formatting of SimplicityHL code
![formatting][8]

## Formatting

The language server formats `.simf` files with the same `simfmt` that `simplex fmt` runs, so editor formatting and `simplex fmt --check` give the same result. Install it with `simplexup`. The extension sets itself as the default formatter for SimplicityHL, so **Format Document** and `editor.formatOnSave` work without extra setup. The nearest `simfmt.toml` applies.

To use a different `simfmt` binary, set `simplicityhl.formatter.path` in your user settings. Formatting requires `simplicityhl-lsp` 0.9.1 or newer.

## Experimental features

Open Settings and search for `SimplicityHL: Experimental Features`. `Imports`, `Enums`, and `Raw Hash` are independent checkboxes and all are disabled by default.

Import and module syntax requires `simplicityhl.experimentalFeatures.imports`. Enum syntax requires `simplicityhl.experimentalFeatures.enums`. The `raw_hash::<T>(tuple)` builtin requires `simplicityhl.experimentalFeatures.rawHash`. The extension sends these choices to the LSP and adds the matching `-Z` flags to its direct `simc` commands and tasks.

The enum switch requires `simplicityhl-lsp` and `simc` 0.7.0 or newer. The `raw_hash` builtin requires `simplicityhl-lsp` 0.10.0 and `simc` 0.9.0 or newer.

The language server owns `Simplex.toml` discovery and imported-file analysis. The extension does not duplicate that resolver. Direct `simc` commands currently add feature flags only; they do not translate Simplex dependencies into `--dep` arguments. Use the project build tooling or invoke `simc` with the required dependency mappings for projects with external imports.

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
