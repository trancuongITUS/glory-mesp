import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

// CSS roles resolve on <html>, including overlays appended outside the app shell.
const overlay = {
  background: 'var(--mesp-surface-raised)',
  borderColor: 'var(--mesp-border)',
  color: 'var(--mesp-fg)',
};
const scheme = {
  overlay: { modal: overlay, popover: overlay, select: overlay },
  primary: {
    color: 'var(--mesp-primary)',
    hoverColor: 'var(--mesp-primary-hover)',
    activeColor: 'var(--mesp-primary-active)',
    contrastColor: 'var(--mesp-button-primary-text)',
  },
  text: { color: 'var(--mesp-fg)', mutedColor: 'var(--mesp-fg-muted)' },
  content: {
    background: 'var(--mesp-surface)',
    hoverBackground: 'var(--mesp-surface-hover)',
    borderColor: 'var(--mesp-border)',
    color: 'var(--mesp-fg)',
  },
  highlight: {
    background: 'var(--mesp-primary-soft)',
    focusBackground: 'var(--mesp-primary-soft-hover)',
    color: 'var(--mesp-fg)',
    focusColor: 'var(--mesp-fg)',
  },
  formField: {
    background: 'var(--mesp-surface)',
    color: 'var(--mesp-fg)',
    disabledColor: 'var(--mesp-fg-disabled)',
    disabledBackground: 'var(--mesp-surface-sunken)',
    borderColor: 'var(--mesp-border-strong)',
    hoverBorderColor: 'var(--mesp-fg-subtle)',
    focusBorderColor: 'var(--mesp-border-focus)',
    invalidBorderColor: 'var(--mesp-danger)',
    placeholderColor: 'var(--mesp-fg-subtle)',
  },
};
const buttonScheme = {
  text: {
    primary: {
      color: 'var(--mesp-link)',
      hoverBackground: 'var(--mesp-primary-soft)',
      activeBackground: 'var(--mesp-primary-soft-hover)',
    },
  },
  root: {
    secondary: {
      background: 'var(--mesp-surface)',
      color: 'var(--mesp-fg)',
      borderColor: 'var(--mesp-border)',
      hoverBackground: 'var(--mesp-surface-hover)',
      hoverColor: 'var(--mesp-fg)',
      activeBackground: 'var(--mesp-surface-sunken)',
    },
    danger: {
      background: 'var(--mesp-danger)',
      borderColor: 'var(--mesp-danger)',
      color: 'var(--mesp-button-danger-text)',
      hoverColor: 'var(--mesp-button-danger-text)',
      activeColor: 'var(--mesp-button-danger-text)',
      hoverBackground: 'var(--mesp-danger-hover)',
      hoverBorderColor: 'var(--mesp-danger-hover)',
      activeBackground: 'var(--mesp-danger-hover)',
    },
  },
};
export const mespPreset = definePreset(Aura, {
  semantic: {
    primary: Object.fromEntries(
      [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((step) => [
        step,
        `var(--blue-${step})`,
      ]),
    ),
    focusRing: {
      width: '2px',
      style: 'solid',
      color: 'var(--mesp-border-focus)',
      offset: 'var(--mesp-focus-offset)',
    },
    formField: {
      borderRadius: 'var(--radius)',
      paddingX: 'var(--mesp-control-padding-x)',
      paddingY: '0',
      fontSize: 'var(--text-md)',
    },
    colorScheme: { light: scheme, dark: scheme },
  },
  components: {
    datatable: {
      headerCell: { padding: 'var(--space-2) var(--mesp-control-padding-x)' },
      bodyCell: { padding: 'var(--space-1) var(--mesp-control-padding-x)' },
    },
    button: { colorScheme: { light: buttonScheme, dark: buttonScheme } },
  },
});
