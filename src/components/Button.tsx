import type { ComponentProps, Ref } from 'react';
import { Link, type LinkProps } from 'react-router';
import type { ButtonStyle } from '../types/button';
import { buttonClass } from '../utils/buttonClass';

type ButtonProps = ButtonStyle & Omit<ComponentProps<'button'>, 'className'>;
type ButtonLinkProps = ButtonStyle & Omit<LinkProps, 'className'> & { ref?: Ref<HTMLAnchorElement> | undefined };

/** The one button of the platform: pick the look with `variant` and `size`; every size has a single height. */
export const Button = ({ variant, size, fullWidth, className, type = 'button', ...rest }: ButtonProps) => (
  // The type is a prop that defaults to 'button', which the rule cannot see.
  // oxlint-disable-next-line react/button-has-type
  <button type={type} className={buttonClass({ variant, size, fullWidth, className })} {...rest} />
);

/** A link that looks exactly like a `Button`. */
export const ButtonLink = ({ variant, size, fullWidth, className, ...rest }: ButtonLinkProps) => (
  <Link className={buttonClass({ variant, size, fullWidth, className })} {...rest} />
);
