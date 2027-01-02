export * from './binding.js';

export interface InitOptions {
  /**
   * URL or contents of `binding.wasm`.
   * By default it is loaded from the same location as the module.
   */
  wasm?: string | URL | ArrayBuffer | ArrayBufferView;
}

/**
 * Instantiate the module. Every call creates an independent instance, so share the result.
 * The result has the same api as the native package.
 */
export default function init(options?: InitOptions): Promise<typeof import('./binding.js')>;
