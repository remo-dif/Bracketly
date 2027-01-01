import { defineMain } from '@storybook/nextjs-vite/node';
import { transformWithOxc } from 'vite';

export default defineMain({
  "stories": [
    "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"
  ],
  "addons": [
    "@storybook/addon-a11y",
    "@storybook/addon-docs",
    "@storybook/addon-themes",
    "@storybook/addon-vitest"
  ],
  "framework": "@storybook/nextjs-vite",
  viteFinal(config) {
    // The Next.js SWC plugin treats .mts modules as plain JavaScript.
    config.plugins ??= [];
    config.plugins.unshift({
      name: 'bracketly-mts',
      enforce: 'pre',
      transform(code, id) {
        if (/\/src\/.*\.mts$/.test(id)) {
          return transformWithOxc(code, id, { lang: 'ts' });
        }
      },
    });
    return config;
  },
});
