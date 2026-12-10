// Postinstall for @tosuapp/lazer-calculator: initializes the vendored osu
// repository (lib/vendor) at the revision pinned in package.json, applies the
// gradual-diff patch on top of it, and leaves a patch-head branch the root
// create-patch script uses to regenerate the patch.
//
// Skips the whole work when vendor already holds the pinned revision. In a
// dev checkout (lib/.dev-marker present) the patch is applied with git am so
// its identity is preserved; in production (no marker) git apply is used
// because the user may not have set a git identity.
//
// Usage: `node lib/postinstall.ts`
import { spawn, exec } from 'node:child_process';
import packageJSON from './package.json' with { type: 'json' };
import { once } from 'node:events';
import { mkdir, access, rm } from 'node:fs/promises';
import { F_OK } from 'node:constants';
import { promisify } from 'node:util';


await postinstall();


/**
 * Initializes the vendor directory, unless it already holds the pinned revision.
 */
async function postinstall(): Promise<void> {
    if (await checkVendor(packageJSON.osu.revision)) {
        console.warn('vendor is already initialized, skipping postinstall');
        return;
    }
    await rm('vendor', { recursive: true, force: true });

    // Fetch osu repository
    await mkdir('vendor', { recursive: true });
    await run('git', ['-C', 'vendor', 'init']);
    await run('git', ['-C', 'vendor', 'remote', 'add', 'origin', packageJSON.osu.repository]);
    await run('git', ['-C', 'vendor', 'fetch', '--depth', '1', 'origin', packageJSON.osu.revision]);
    await run('git', ['-C', 'vendor', 'checkout', 'FETCH_HEAD']);

    // Create a checkpoint branch for creating patch.
    await run('git', ['-C', 'vendor', 'branch', 'patch-head']);

    // Apply patches
    if (await checkDevMarker()) {
        await run('git', ['-C', 'vendor', 'am', '--whitespace=fix', '-3', '../patches/0001-Gradual-diff-calculator.patch']);
    } else {
        // user may not have set identity in production, so use apply instead of am
        await run('git', ['-C', 'vendor', 'apply', '--whitespace=fix', '-C0', '-3', '../patches/0001-Gradual-diff-calculator.patch']);
    }
}


/**
 * Check if vendor is already initialized with the given revision.
 */
async function checkVendor(revision: string): Promise<boolean> {
    try {
        return (await promisify(exec)('git -C vendor rev-parse patch-head', { cwd: import.meta.dirname })).stdout.trim() === revision;
    } catch {
        return false;
    }
}


/**
 * Run command
 */
async function run(command: string, args: string[]): Promise<void> {
    const [code, signal] = await once(spawn(command, args, { cwd: import.meta.dirname, stdio: 'inherit' }), 'close');

    if (code !== 0) {
        throw new Error(`Command "${command} ${args.join(' ')}" exited with code ${code ?? signal}`);
    }
}


/**
 * Check if .dev-marker file exists, which indicates that the user is in local environment.
 */
async function checkDevMarker(): Promise<boolean> {
    try {
        await access('.dev-marker', F_OK);
        return true;
    } catch {
        return false;
    }
}
