import { ArtemisPluginConfig } from '../../types';

export const PixelCardConfig: ArtemisPluginConfig = {
  componentName: 'PixelCard',
  props: {
    variant: {
      type: 'select',
      label: 'Card Style',
      defaultValue: 'elevated',
      options: [
        { label: 'Elevated', value: 'elevated' },
        { label: 'Outlined', value: 'outlined' },
        { label: 'Flat', value: 'flat' },
      ],
    },
    title: {
      type: 'text',
      label: 'Card Title',
      defaultValue: 'Card Title',
    },
     showFooter: {
      type: 'boolean',
      label: 'Show Footer',
      defaultValue: false,
    },
     hoverable: {
      type: 'boolean',
      label: 'Hover Effect',
      defaultValue: true,
    }
  }
};
