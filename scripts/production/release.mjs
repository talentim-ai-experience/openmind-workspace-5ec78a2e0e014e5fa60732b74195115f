import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
function run(command, args) {
  return execFileSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
}
function aws(args) {
  return JSON.parse(run('aws', [...args, '--output', 'json']));
}
const TF_DIR = 'infra/terraform/environments/production';
const outputs = JSON.parse(
  run('terraform', [`-chdir=${TF_DIR}`, 'output', '-json']),
);
const value = (key) => outputs[key].value;
const expected = process.env['OPENMIND_AWS_ACCOUNT_ID'];
assert(expected, 'Set OPENMIND_AWS_ACCOUNT_ID');
assert.equal(
  aws(['sts', 'get-caller-identity']).Account,
  expected,
  'Wrong deployment account',
);
const cluster = value('cluster');
assert(cluster.startsWith('openmind-'), 'Invalid cluster');
// Migrate before any service rolls to a new task revision.
const started = aws([
  'ecs',
  'run-task',
  '--cluster',
  cluster,
  '--task-definition',
  value('migration_task_definition'),
  '--launch-type',
  'FARGATE',
  '--network-configuration',
  JSON.stringify(value('migration_network')),
]);
assert(!started.failures?.length, 'Migration could not start');
const task = started.tasks[0].taskArn;
run('aws', [
  'ecs',
  'wait',
  'tasks-stopped',
  '--cluster',
  cluster,
  '--tasks',
  task,
]);
const finished = aws([
  'ecs',
  'describe-tasks',
  '--cluster',
  cluster,
  '--tasks',
  task,
]);
assert.equal(
  finished.tasks[0].containers[0].exitCode,
  0,
  'Migration failed; rollout stopped',
);
const previous = {};
try {
  for (const [service, definition] of Object.entries(
    value('service_task_definitions'),
  )) {
    previous[service] = aws([
      'ecs',
      'describe-services',
      '--cluster',
      cluster,
      '--services',
      service,
    ]).services[0].taskDefinition;
    aws([
      'ecs',
      'update-service',
      '--cluster',
      cluster,
      '--service',
      service,
      '--task-definition',
      definition,
      '--desired-count',
      '1',
    ]);
  }
  run('aws', [
    'ecs',
    'wait',
    'services-stable',
    '--cluster',
    cluster,
    '--services',
    ...Object.keys(previous),
  ]);
  run('aws', [
    's3',
    'sync',
    'dist/web',
    `s3://${value('web_bucket')}`,
    '--cache-control',
    'public,max-age=300',
    '--exclude',
    'index.html',
  ]);
  run('aws', [
    's3',
    'cp',
    'dist/web/index.html',
    `s3://${value('web_bucket')}/index.html`,
    '--cache-control',
    'no-cache',
    '--content-type',
    'text/html',
  ]);
  aws([
    'cloudfront',
    'create-invalidation',
    '--distribution-id',
    value('distribution_id'),
    '--paths',
    '/*',
  ]);
  console.log(`Released ${value('url')}`);
} catch (error) {
  for (const [service, definition] of Object.entries(previous))
    aws([
      'ecs',
      'update-service',
      '--cluster',
      cluster,
      '--service',
      service,
      '--task-definition',
      definition,
    ]);
  throw error;
}
