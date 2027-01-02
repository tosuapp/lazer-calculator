[![Npm][npm-badge]][npm-url]
[![Npm wasm][wasm-npm-badge]][wasm-npm-url]

[npm-badge]: https://img.shields.io/npm/v/@tosuapp/pp-calculator
[npm-url]: https://www.npmjs.com/package/@tosuapp/pp-calculator
[wasm-npm-badge]: https://img.shields.io/npm/v/@tosuapp/pp-calculator-wasm
[wasm-npm-url]: https://www.npmjs.com/package/@tosuapp/pp-calculator-wasm

# Tosu lazer pp calculator
osu!lazer Node.js napi and wasm binding with various utilities for calculating performance points and difficulty.

## Versioning
Example: 0.5.0-20260727-main.0

* `0.5.0`: Library version.
* `20260727`: Pp calculator version / release date.
* `main`: Pp calculator branch (e.g. main, pp-dev).
* `0`: Pre-release version.

## Features
* Highly efficient gradual difficulty attribute calculation and beatmap subsetting.
* Performance point calculator.
* Skill strains for graph visualization.
* Lazer mod parsing with json settings.
* Beatmap gamemode conversion.
* Hit results simulator.
* Accuracy calculator.
* Calculate Beatmap difficulty with/without mods applied.
* Calculate hit windows for given beatmap and mods.

## Credits
 * [osu-tools](https://github.com/ppy/osu-tools): Score simulator and accuracy calculation code.
  
## Development
### Project Structure
* `vendor`: Vendored osu!lazer repository with local patches applied.
* `patches`: osu!lazer local patches for gradual calculation and skill strains.
* `native`: Main source code, shared by the native and WebAssembly builds.
* `native/wasm`: Build settings and glue for WebAssembly. Independent of the api.
* `packages/napi`: Platform universal napi npm package. Loads the package for the current platform.
* `packages/win32-x64`, `packages/linux-x64`: Platform specific napi npm packages.
* `packages/wasm`: WebAssembly npm package.

### Requirements
* Node.js >= 24
* Git
* dotnet SDK >= 10.0
* pnpm
* [Emscripten](https://emscripten.org/docs/getting_started/downloads.html) 3.1.56 with the `EMSDK` environment variable pointing to it (WebAssembly build only)

### Setup
1. Run the following command to setup lazer and install dependencies:
```bash
pnpm install
```

2. Run the following command to build the project:
```bash
pnpm build
```
Use `pnpm build:napi` or `pnpm build:wasm` to build only one of them. Do not run both at the same time, they share the restore output of the vendored projects.

## Scripts
* Updating vendored osu!lazer repository:
```bash
pnpm set-vendor \[branch or commit hash\] \[repository_url\]
```
You can also use `update-vendor` Github Actions.

* Creating local patches in osu!lazer:
```bash
pnpm create-patch
```
To create a patch, create changes and make commits in `vendor` and run the command above.
The created patch is in `patches` directory.

## License
This project is licensed under the LGPL-3.0 License.
See the [LICENSE](LICENSE) file for details.
