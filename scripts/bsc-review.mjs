// Read-only. Run node scripts/bsc-review.mjs > review.json from the repository.
// A match covers one circuit and one block. It never authorizes deployment or execution.
import { reviewBsc } from '../src/core/bsc-review.js';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const result = await reviewBsc();
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== 'MATCH') process.exitCode = 1;
}
