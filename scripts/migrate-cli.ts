import { migrate } from './migrate';
if (process.argv.includes('--local')) {
  throw new Error('The --local migration option is no longer supported.');
}
migrate().catch(() => {
  console.error(
    'Migration failed. Check database configuration and connectivity.',
  );
  process.exitCode = 1;
});
