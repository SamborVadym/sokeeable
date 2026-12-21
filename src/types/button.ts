export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'light' | 'link' | 'danger' | 'danger-soft' | 'success' | 'nav';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonStyle = {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  fullWidth?: boolean | undefined;
  className?: string | undefined;
};
