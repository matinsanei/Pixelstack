import { ArtemisPluginConfig } from '../../types';

export const PixelButtonConfig: ArtemisPluginConfig = {
  componentName: 'PixelButton',
  props: {
    variant: {
      type: 'select',
      label: 'Variant',
      defaultValue: 'primary',
      options: [
        { label: 'Primary', value: 'primary' },
        { label: 'Secondary', value: 'secondary' },
        { label: 'Outline', value: 'outline' },
        { label: 'Ghost', value: 'ghost' },
        { label: 'Danger', value: 'danger' },
      ],
      description: 'The visual style of the button',
    },
    size: {
      type: 'select',
      label: 'Size',
      defaultValue: 'md',
      options: [
        { label: 'Small', value: 'sm' },
        { label: 'Medium', value: 'md' },
        { label: 'Large', value: 'lg' },
      ],
    },
    label: {
      type: 'text',
      label: 'Label',
      defaultValue: 'Button',
    },
    disabled: {
      type: 'boolean',
      label: 'Disabled',
      defaultValue: false,
    },
    fullWidth: {
      type: 'boolean',
      label: 'Full Width',
      defaultValue: false,
    }
  }
};
