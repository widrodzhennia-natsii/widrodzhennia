import { runVersionBump } from './bump-version.js';

try {
  runVersionBump();
} catch (err) {
  console.error('Failed to bump version:', err);
  process.exit(1);
}
