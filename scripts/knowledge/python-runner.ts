import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { LocalConfig } from './local-config.ts';

export type Runner = (
  args: string[],
  config: LocalConfig,
  cancelled: () => boolean,
) => Promise<void>;

export async function pythonRunner(
  args: string[],
  config: LocalConfig,
  cancelled: () => boolean,
) {
  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(config.python, args, {
      cwd: resolve('services/document-parser'),
      stdio: ['ignore', 'ignore', 'pipe'],
      env: {
        ...process.env,
        OMP_NUM_THREADS: '2',
        TOKENIZERS_PARALLELISM: 'false',
        ...(config.offline ? { HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1' } : {}),
      },
    });
    // Suppress library output: it may contain source text or local paths. Store safe codes only.
    child.stderr?.resume();
    let reason = '';
    let escalation: ReturnType<typeof setTimeout> | undefined;
    const stop = (code: string) => {
      if (!reason) {
        reason = code;
        child.kill('SIGTERM');
        escalation = setTimeout(() => child.kill('SIGKILL'), 1500).unref();
      }
    };
    const timeout = setTimeout(() => stop('EXTRACTION_TIMEOUT'), config.timeoutMs);
    const poll = setInterval(() => {
      if (cancelled()) stop('CANCELLED');
      if (process.platform === 'linux' && child.pid) {
        try {
          const rss = Number(
            readFileSync(`/proc/${child.pid}/status`, 'utf8').match(
              /VmRSS:\s+(\d+)/,
            )?.[1] || 0,
          );
          if (rss > config.maxRssMiB * 1024) stop('MEMORY_BUDGET');
        } catch {
          /* process exited */
        }
      }
    }, 200);
    child.on('error', () => {
      clearTimeout(escalation);
      clearTimeout(timeout);
      clearInterval(poll);
      reject(new Error('PYTHON_UNAVAILABLE'));
    });
    child.on('exit', (code) => {
      clearTimeout(escalation);
      clearTimeout(timeout);
      clearInterval(poll);
      if (code === 0 && !reason) resolvePromise();
      else reject(new Error(reason || 'PARSER_FAILED_CHECK_MODELS_AND_PDF'));
    });
  });
}
