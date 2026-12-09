/** The program and witness from simc's output: JSON with `--json`, otherwise labelled lines. */
export function parseCompilerOutput(
  stdout: string,
  json: boolean,
): { program?: string; witness?: string } {
  if (json) {
    try {
      const { program, witness } = JSON.parse(stdout);
      return { program, witness };
    } catch {
      return { program: stdout };
    }
  }

  return {
    program: stdout.match(/Program:\s*\n(.+)/)?.[1]?.trim(),
    witness: stdout.match(/Witness:\s*\n(.+)/)?.[1]?.trim(),
  };
}
