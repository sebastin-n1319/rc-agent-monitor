import { describe, it, expect } from 'vitest';
const DN = require('../../lib/ticket-doc-note');

describe('RingCentral callback number (Batch 441, #434311)', () => {
  const t = { ticketNumber: '434311', email: 'office@example.com', phone: '514 684 3636', contact: { firstName: '', lastName: '' } };
  const crm = { rcOk: true, account: { name: 'Example Chiropractic', number: '53065' }, header: {}, facts: { stage: 'CSM' } };
  it('uses the number that called, not the linked contact phone', () => {
    const h = DN.header(t, crm, null, { caller: '5857344926' });
    expect(h['Callback Number']).toBe('(585) 734-4926');
  });
  it('keeps the contact phone on other tickets', () => {
    expect(DN.header(t, crm, null, null)['Callback Number']).toBe('(514) 684-3636');
  });
});
