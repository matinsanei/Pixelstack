// src/types/postcss-prefix-selector.d.ts
declare module 'postcss-prefix-selector' {
  import { PluginCreator } from 'postcss';

  interface PrefixSelectorOptions {
    prefix?: string;
    exclude?: string[];
    transform?: (
      prefix: string,
      selector: string,
      prefixedSelector: string
    ) => string;
  }

  const plugin: PluginCreator<PrefixSelectorOptions>;
  export default plugin;
}