// Copy napi build output into the npm package
import { copyFile } from 'node:fs/promises';

const prebuiltPath = `${process.platform}-${process.arch}`;
for (const file of ['binding.node', 'binding.d.ts']) {
    await copyFile(
        new URL(`../native/dist/${file}`, import.meta.url),
        new URL(`../packages/${prebuiltPath}/${file}`, import.meta.url),
    );
}
