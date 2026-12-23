import { copyToClipboard, duelShareLinks } from '../../src/utils/duelShare';

describe('duelShare', () => {
  it('builds the chat app links with the message and the link', () => {
    const links = duelShareLinks('https://x.test/d', 'Hi');
    expect(links.map((link) => link.id)).toEqual(['telegram', 'whatsapp', 'viber']);
    expect(links[0]?.href).toBe(`https://t.me/share/url?url=${encodeURIComponent('Hi\nhttps://x.test/d')}`);
    expect(links[1]?.href).toBe('https://wa.me/?text=Hi%0Ahttps%3A%2F%2Fx.test%2Fd');
    expect(links[2]).toMatchObject({ href: 'viber://forward?text=Hi%0Ahttps%3A%2F%2Fx.test%2Fd', newTab: false });
  });

  it('copies, softly failing', async () => {
    const writeText = jest.fn(async () => undefined);
    expect(await copyToClipboard('a', { clipboard: { writeText } })).toBe(true);
    expect(writeText).toHaveBeenCalledWith('a');
    expect(await copyToClipboard('a', {})).toBe(false);
    expect(await copyToClipboard('a', { clipboard: { writeText: async () => Promise.reject(new Error('no')) } })).toBe(false);
  });
});
