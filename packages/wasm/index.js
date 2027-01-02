import { createContext } from '@emnapi/runtime';
import createModule from './binding.js';
import setExports from './exports.js';

const module = await createModule();
setExports(module.emnapiInit({ context: createContext() }));

export * from './exports.js';
