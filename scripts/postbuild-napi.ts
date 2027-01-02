// Copy napi build output into the npm package
import { copyFile, readFile, writeFile } from 'node:fs/promises';

const distUrl = new URL('../native/dist/', import.meta.url);
const packageUrl = new URL(`../packages/${process.platform}-${process.arch}/`, import.meta.url);

await copyFile(new URL('binding.node', distUrl), new URL('binding.node', packageUrl));

// Generated typings reference .NET types which are not exported, hide the errors from users.
const typings = await readFile(new URL('binding.d.ts', distUrl), 'utf-8');
await writeFile(new URL('binding.d.ts', packageUrl), `// @ts-nocheck\n${typings}`);
