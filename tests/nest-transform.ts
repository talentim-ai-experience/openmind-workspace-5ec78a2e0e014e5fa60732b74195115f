import { transformSync } from '@swc/core';
export const NEST_TRANSFORM = {
  name: 'nest-metadata',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (
      !id.endsWith('.ts') ||
      id.includes('/node_modules/') ||
      id.includes('/web/')
    )
      return null;
    return transformSync(code, {
      filename: id,
      jsc: {
        parser: { syntax: 'typescript', decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
        target: 'es2022',
      },
      module: { type: 'es6' },
      sourceMaps: true,
    });
  },
};
