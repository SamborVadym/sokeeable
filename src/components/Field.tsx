import type { ComponentProps } from 'react';
import type { FieldStyle } from '../types/field';
import { fieldClass } from '../utils/fieldClass';

type InputProps = FieldStyle & Omit<ComponentProps<'input'>, 'className'>;
type SelectProps = FieldStyle & Omit<ComponentProps<'select'>, 'className'>;
type TextAreaProps = FieldStyle & Omit<ComponentProps<'textarea'>, 'className'>;

/** The one text input of the platform. */
export const TextInput = ({ tone, className, ...rest }: InputProps) => (
  <input className={fieldClass({ tone, className })} {...rest} />
);

/** The one select of the platform, looking like `TextInput`. */
export const Select = ({ tone, className, ...rest }: SelectProps) => (
  <select className={fieldClass({ tone, className }, 'select')} {...rest} />
);

/** The one text area of the platform, for longer text: looks like `TextInput`, taller, and the player can make it taller still. */
export const TextArea = ({ tone, className, ...rest }: TextAreaProps) => (
  <textarea className={fieldClass({ tone, className }, 'textarea')} {...rest} />
);
