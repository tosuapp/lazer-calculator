import { createContext } from '@emnapi/runtime';
import createModule from './binding.js';

/**
 * Instantiate the module. Every call creates an independent instance, so share the result.
 * @param {import('./index.js').InitOptions} [options]
 */
export default async function init({ wasm } = {}) {
  const module = await createModule({
    ...(wasm instanceof ArrayBuffer || ArrayBuffer.isView(wasm) ? { wasmBinary: wasm } : {}),
    ...(typeof wasm === 'string' || wasm instanceof URL ? { locateFile: () => String(wasm) } : {}),
  });

  return module.emnapiInit({ context: createContext() });
}
