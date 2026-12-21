import { fieldClass } from '../../src/utils/fieldClass';

describe('fieldClass', () => {
  it('gives every field one height and radius', () => {
    const cls = fieldClass();
    expect(cls).toContain('h-11');
    expect(cls).toContain('rounded-xl');
    expect(cls).toContain('w-full');
    expect(cls).toContain('bg-slate-900');
  });

  it('has a raised tone for fields on the page itself', () => {
    expect(fieldClass({ tone: 'raised' })).toContain('bg-slate-800');
  });

  it('makes a select clickable instead of full width, and adds classes', () => {
    const cls = fieldClass({ className: 'min-w-0' }, 'select');
    expect(cls).toContain('cursor-pointer');
    expect(cls).not.toContain('w-full');
    expect(cls).toContain('min-w-0');
  });

  it('lets a text area grow instead of keeping one height', () => {
    const cls = fieldClass({}, 'textarea');
    expect(cls).toContain('min-h-32');
    expect(cls).not.toContain('h-11');
    expect(cls).toContain('w-full');
  });
});
