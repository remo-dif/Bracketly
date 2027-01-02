import { definePreview } from '@storybook/nextjs-vite'
import addonA11y from '@storybook/addon-a11y';
import addonDocs from '@storybook/addon-docs';
import addonThemes, { withThemeByDataAttribute } from '@storybook/addon-themes';
import { useEffect } from 'react';
import { useTheme } from 'next-themes';
import { ThemeProvider, THEMES } from '../src/components/ThemeProvider';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import '@fontsource/barlow-condensed/latin-900.css';
import '@fontsource-variable/inter/wght.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '../src/app/globals.css';

function ToolbarTheme({ theme }: { theme: string }) {
  const { setTheme } = useTheme();
  useEffect(() => { setTheme(theme); }, [theme, setTheme]);
  return null;
}

export default definePreview({
  addons: [addonA11y(), addonDocs(), addonThemes()],
  tags: ['autodocs'],
  initialGlobals: { backgrounds: { value: 'app' } },
  decorators: [
    withThemeByDataAttribute({
      themes: Object.fromEntries(THEMES.map(name => [name, name])),
      defaultTheme: 'light',
      attributeName: 'data-theme',
    }),
    (Story, context) => (
      <ThemeProvider>
        <ToolbarTheme theme={context.globals.theme ?? 'light'} />
        <Story />
      </ThemeProvider>
    ),
  ],
  parameters: {
    nextjs: { appDirectory: true },
    backgrounds: {
      options: {
        app: { name: 'Page', value: 'var(--surface-base)' },
        panel: { name: 'Panel', value: 'var(--surface)' },
      },
    },
    controls: {
      matchers: {
       color: /(background|color)$/i,
       date: /Date$/i,
      },
    },
  },
});
