// Copy wasm build output into the npm package
import { copyFile } from 'node:fs/promises';

for (const file of ['binding.js', 'binding.wasm', 'binding.d.ts']) {
    await copyFile(
        new URL(`../lib/native/dist/wasm/${file}`, import.meta.url),
        new URL(`../prebuilts/wasm/${file}`, import.meta.url),
    );
}
