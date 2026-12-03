export function serviceUrl(envName: string, localDefault: string) {
  const configured = process.env[envName];
  if (process.env['NODE_ENV'] === 'production' && !configured)
    throw new Error(`${envName} is required in production.`);
  const value = configured ?? localDefault;
  const url = new URL(value);
  if (
    url.username ||
    url.password ||
    !['http:', 'https:'].includes(url.protocol) ||
    (process.env['NODE_ENV'] === 'production' && url.protocol !== 'https:')
  )
    throw new Error(`${envName} must use verified HTTPS in production.`);
  return value.replace(/\/$/, '');
}
