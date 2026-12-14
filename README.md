[![Npm][prebuilt-npm-badge]][prebuilt-npm-url]
[![Npm][npm-badge]][npm-url]
[![Npm][web-npm-badge]][web-npm-url]

[prebuilt-npm-badge]: https://img.shields.io/npm/v/@tosuapp/lazer-calculator-prebuilt
[prebuilt-npm-url]: https://www.npmjs.com/package/@tosuapp/lazer-calculator-prebuilt
[npm-badge]: https://img.shields.io/npm/v/@tosuapp/lazer-calculator
[npm-url]: https://www.npmjs.com/package/@tosuapp/lazer-calculator
[web-npm-badge]: https://img.shields.io/npm/v/@tosuapp/lazer-calculator-web
[web-npm-url]: https://www.npmjs.com/package/@tosuapp/lazer-calculator-web

# Tosu lazer pp calculator
osu!lazer bindings for calculating performance points and difficulty, with utilities for gradual difficulty, hit results simulation, and hit windows.

| Package | Runtime | API |
| --- | --- | --- |
| `@tosuapp/lazer-calculator` | Node.js (N-API, native AOT) | Synchronous JS classes |
| `@tosuapp/lazer-calculator-prebuilt` | Node.js (prebuilt `.node` per platform) | Same JS classes |
| `@tosuapp/lazer-calculator-web` | Browser (WebAssembly, .NET 10 Mono) | Same JS classes; the browser load is asynchronous |

`@tosuapp/lazer-calculator-web` loads the .NET WebAssembly bundle (a WBC1 container in `bundle/`) by path relative to its own URL, so the package folder can be served like any static site. Bundled apps point `globalThis.__LAZER_CALCULATOR_WASM_BUNDLE_URL__` at the hosted `bundle/` folder instead.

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
* `lib/vendor`: Vendored osu!lazer repository with local patches applied.
* `lib/patches`: osu!lazer local patches for gradual calculation and skill strains.
* `lib/core`: Shared C# calculation core.
* `lib/native`: Node.js N-API binding (native AOT).
* `lib/wasm`: Browser WebAssembly binding.
* `lib/binding.Tests`: Binding test suite against the `.node` and `.wasm` bindings.
* `lib/wasm.Tests`: Browser e2e tests and the smoke test dev server for the wasm.
* `scripts`: Build scripts.
* `prebuilts`: Prebuilded packages for different platforms.

### Requirements
* Node.js >= 24
* Git
* dotnet SDK >= 10.0
* `wasm-tools` dotnet workload (`dotnet workload install wasm-tools`) — only for the WebAssembly target
* pnpm

### Setup
1. Run the following command to setup lazer and install dependencies:
```bash
pnpm install
```

2. Run the following command to build the project:
```bash
pnpm build
```

3. Install chrome (required for wasm):
```bash
pnpm --filter wasm-tests exec playwright install chromium
```

## Scripts
* Updating vendored osu!lazer repository:
```bash
pnpm set-vendor <repository_url> <branch or commit hash>
```
You can also use `update-vendor` Github Actions.

* Creating local patches in osu!lazer:
```bash
pnpm create-patch
```
To create a patch, create changes and make commits in `lib/vendor` and run the command above.
The created patch is in `lib/patches` directory.

## License
This project is licensed under the LGPL-3.0 License.
See the [LICENSE](LICENSE) file for details.
