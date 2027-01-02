import { spawn, exec } from 'node:child_process';
import packageJSON from '../package.json' with { type: 'json' };
import { once } from 'node:events';
import { mkdir, rm } from 'node:fs/promises';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execPromise = promisify(exec);

await postinstall();
async function postinstall() {
    const vendorPath = fileURLToPath(new URL('../vendor', import.meta.url));

    if (await checkVendor(vendorPath, packageJSON.osu.revision)) {
        console.warn('vendor is already initialized, skipping postinstall');
        return;
    }

    await rm(vendorPath, { recursive: true, force: true });

    // Fetch osu repository
    await mkdir(vendorPath, { recursive: true });
    await run('git', ['-C', vendorPath, 'init']);
    await run('git', ['-C', vendorPath, 'remote', 'add', 'origin', packageJSON.osu.repository]);
    await run('git', ['-C', vendorPath, 'fetch', '--depth', '1', 'origin', packageJSON.osu.revision]);
    await run('git', ['-C', vendorPath, 'checkout', 'FETCH_HEAD']);

    // Create a checkpoint branch for creating patch.
    await run('git', ['-C', vendorPath, 'branch', 'patch-head']);

    // Apply patches
    await run(
        'git',
        [
            '-C',
            vendorPath,
            'am',
            '--whitespace=fix',
            '-3',
            '../patches/0001-Gradual-diff-calculator.patch',
        ]
    );
}

/**
 * Check if vendor is already initialized with the given revision.
 */
async function checkVendor(vendorPath: string, revision: string) {
    try {
        const { stdout } = await execPromise(`git -C "${vendorPath}" rev-parse patch-head`, { cwd: import.meta.dirname });
        return stdout.trim() === revision;
    } catch {
        return false;
    }
}

/**
 * Run command
 */
async function run(command: string, args: string[]) {
    const p = spawn(command, args, { cwd: import.meta.dirname, stdio: 'inherit' });
    const [code, signal] = await once(p, 'close');

    if (code !== 0) {
        throw new Error(`Command "${command} ${args.join(' ')}" exited with code ${code ?? signal}`);
    }
}
