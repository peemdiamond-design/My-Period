import { describe, expect, it } from 'vitest';
import type { Appt } from '../appointments/status';
import type { FamilyEvent } from '../family/model';
import { diffGCalEvents, mapAppointment, mapBusyItems, mapFamilyEvent, WEFLOW_SOURCE, type ExistingGCalEvent } from './gcalSync';
import type { BusyItem } from './recurrence';

const appt = (over: Partial<Appt> = {}): Appt => ({
  id: 'a1',
  createdBy: 'u1',
  title: 'กินข้าวเย็น',
  date: '2026-12-30',
  start: '18:00',
  end: '20:00',
  place: 'สยาม',
  status: 'accepted',
  updatedAt: 1,
  ...over,
});

describe('gcalSync', () => {
  it('maps accepted appointment with Bangkok offset and skips cancelled/declined', () => {
    const ev = mapAppointment(appt(), '2026-12-29', '2027-01-10');
    expect(ev).not.toBeNull();
    expect(ev?.summary).toBe('กินข้าวเย็น');
    expect(ev?.start).toEqual({ dateTime: '2026-12-30T18:00:00+07:00', timeZone: 'Asia/Bangkok' });
    expect(ev?.location).toBe('สยาม');
    expect(ev?.extendedProperties.private.weflowKey).toBe('appt:a1');

    expect(mapAppointment(appt({ status: 'pending' }), '2026-12-29', '2027-01-10')?.summary).toBe('กินข้าวเย็น [รอตอบ]');
    expect(mapAppointment(appt({ status: 'cancelled' }), '2026-12-29', '2027-01-10')).toBeNull();
    expect(mapAppointment(appt({ status: 'declined' }), '2026-12-29', '2027-01-10')).toBeNull();
    expect(mapAppointment(appt({ date: '2026-11-01' }), '2026-12-29', '2027-01-10')).toBeNull();
  });

  it('maps family event with family name', () => {
    const fe: FamilyEvent = {
      id: 'f1',
      title: 'ทานข้าวบ้านแม่',
      date: '2026-12-31',
      start: '12:00',
      end: '14:00',
      by: 'u1',
      rsvp: { u1: 'yes' },
      createdAt: 1,
      updatedAt: 1,
    };
    const ev = mapFamilyEvent(fe, 'บ้านเรา', '2026-12-29', '2027-01-10');
    expect(ev?.summary).toBe('ทานข้าวบ้านแม่ (บ้านเรา)');
    expect(ev?.extendedProperties.private.weflowKey).toBe('fev:f1');
  });

  it('maps all-day and recurring busy items', () => {
    const items: BusyItem[] = [
      { id: 'b1', owner: 'u1', title: 'วันหยุด', private: false, date: '2026-12-30', allDay: true, repeat: { freq: 'none' }, exceptions: [] },
      { id: 'b2', owner: 'u1', title: 'เรียน', private: false, date: '2026-12-29', allDay: false, start: '09:00', end: '11:00', repeat: { freq: 'daily' }, exceptions: ['2026-12-30'] },
    ];
    const mapped = mapBusyItems(items, '2026-12-29', '2026-12-31');
    const b1 = mapped.find((e) => e.extendedProperties.private.weflowKey === 'busy:b1:2026-12-30');
    expect(b1?.start).toEqual({ date: '2026-12-30' });
    expect(b1?.end).toEqual({ date: '2026-12-31' });

    const b2Dates = mapped.filter((e) => e.extendedProperties.private.weflowKey.startsWith('busy:b2:')).map((e) => e.extendedProperties.private.weflowKey);
    expect(b2Dates).toEqual(['busy:b2:2026-12-29', 'busy:b2:2026-12-31']);
  });

  it('diffs create/update/delete and never touches non-WeFlow events', () => {
    const a1 = mapAppointment(appt({ id: 'a1', title: 'ใหม่' }), '2026-12-29', '2027-01-10')!;
    const a2 = mapAppointment(appt({ id: 'a2', title: 'เพิ่ม' }), '2026-12-29', '2027-01-10')!;
    const existing: ExistingGCalEvent[] = [
      { id: 'g-manual', summary: 'ประชุมส่วนตัว' },
      { id: 'g-a1', extendedProperties: { private: { weflowSource: WEFLOW_SOURCE, weflowKey: 'appt:a1', weflowHash: 'oldhash' } } },
      { id: 'g-stale', extendedProperties: { private: { weflowSource: WEFLOW_SOURCE, weflowKey: 'appt:old', weflowHash: 'abc' } } },
    ];
    const diff = diffGCalEvents([a1, a2], existing);
    expect(diff.toCreate.map((e) => e.extendedProperties.private.weflowKey)).toEqual(['appt:a2']);
    expect(diff.toUpdate.map((u) => u.id)).toEqual(['g-a1']);
    expect(diff.toDelete).toEqual(['g-stale']);
  });
});
