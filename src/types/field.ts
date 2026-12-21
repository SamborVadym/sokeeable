/** `inset` is for a field sitting on a card (slate-800); `raised` is for a field on the page itself. */
export type FieldTone = 'inset' | 'raised';
export type FieldStyle = { tone?: FieldTone | undefined; className?: string | undefined };
/** Which element the field is: a one-line input, a select, or a text area for longer text. */
export type FieldKind = 'input' | 'select' | 'textarea';
