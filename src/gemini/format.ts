import type { CodeLang, ExecutionRecord, REnvObject } from '@/types';
import { outputToText } from '@/runtime/output';

export const GEMINI_URL = 'https://gemini.google.com/app';
/** Upper bound for a single clipboard transcript (characters). */
export const TRANSCRIPT_CHAR_LIMIT = 60_000;

export interface GeminiContextOptions {
  /** Optional list of relevant objects in the environment to mention. */
  objects?: REnvObject[];
  /** The request text appended at the end. */
  request?: string;
  language?: 'he' | 'en';
}

function langName(exec: Pick<ExecutionRecord, 'lang'>): 'R' | 'Python' {
  return exec.lang === 'python' ? 'Python' : 'R';
}

function defaultRequest(exec: Pick<ExecutionRecord, 'lang'>): string {
  return `Please evaluate my code based on these actual ${langName(exec)} results.`;
}

function section(title: string, body: string): string {
  return `${title}\n\n${body.trim() ? body : '(no output)'}\n`;
}

export function formatCode(exec: ExecutionRecord): string {
  return exec.code;
}

export function formatOutput(exec: ExecutionRecord): string {
  return outputToText(exec.output);
}

export function formatCodeAndOutput(exec: ExecutionRecord): string {
  const L = langName(exec);
  return `${section(`${L} code executed:`, exec.code)}\n${section(`Actual ${L} output:`, formatOutput(exec))}`;
}

/** Clipboard-ready context message for the Gemini course tutor. Nothing here is fabricated: output is copied verbatim. */
export function formatGeminiContext(exec: ExecutionRecord, opts: GeminiContextOptions = {}): string {
  const normal = exec.output.filter((c) => c.kind === 'stdout' || c.kind === 'stderr' || c.kind === 'message').map((c) => c.text).join('\n');
  const warnings = exec.output.filter((c) => c.kind === 'warning').map((c) => c.text).join('\n');
  const errors = exec.output.filter((c) => c.kind === 'error').map((c) => c.text).join('\n');
  const L = langName(exec);
  const parts: string[] = [section(`${L} code executed:`, exec.code)];
  parts.push(section(`Actual ${L} output:`, normal));
  if (warnings) parts.push(section('Warnings:', warnings));
  if (errors) parts.push(section('Error:', errors));
  if (exec.plotIds.length > 0) parts.push(`Plots produced: ${exec.plotIds.length} (image not included; attach separately if needed)\n`);
  if (opts.objects && opts.objects.length > 0) {
    const lines = opts.objects.map((o) => `- ${o.name}: ${o.className} ${o.dims}${o.preview ? ` — ${o.preview}` : ''}`);
    parts.push(section(`Relevant objects in the ${L} environment:`, lines.join('\n')));
  }
  const request = opts.request ?? defaultRequest(exec);
  parts.push(`Request:\n${request}`);
  return parts.join('\n');
}

export function formatTranscript(execs: ExecutionRecord[], limit = TRANSCRIPT_CHAR_LIMIT): { text: string; truncated: boolean; included: number } {
  const blocks: string[] = [];
  let total = 0;
  let included = 0;
  // Include the most recent executions first, then restore chronological order.
  for (let i = execs.length - 1; i >= 0; i--) {
    const e = execs[i];
    const prompt = e.lang === 'python' ? '>>> ' : '> ';
    const block = `${prompt}${e.code.split('\n').join(`\n${prompt}`)}\n${formatOutput(e)}\n`;
    if (total + block.length > limit) break;
    blocks.unshift(block);
    total += block.length;
    included++;
  }
  return { text: blocks.join('\n'), truncated: included < execs.length, included };
}

/**
 * Select the environment objects referenced by the executed code. In R a dot
 * is part of a name (df.clean); in Python it separates attribute access
 * (df.describe()), so Python names are matched without dots.
 */
export function relevantObjects(code: string, env: REnvObject[], lang: CodeLang = 'r'): REnvObject[] {
  const pattern = lang === 'python' ? /[A-Za-z_][A-Za-z0-9_]*/g : /[A-Za-z.][A-Za-z0-9._]*/g;
  const ids = new Set(code.match(pattern) ?? []);
  return env.filter((o) => ids.has(o.name)).slice(0, 8);
}
