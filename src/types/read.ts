/**
 * What reading a shared record (a duel, a class game) gave: the record, `missing` when the server says there is none,
 * or `failed` when it couldn't be read (offline, a server error), so a page never mistakes a dropped request for a
 * record that doesn't exist.
 */
export type Read<T> = T | 'missing' | 'failed';
