import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSlot, deleteSlot } from '../src/controllers/slot.controller.js';
import { mockRes, mockDb } from './helpers.js';

const userId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const salonId = '11111111-2222-3333-4444-555555555555';
const serviceId = 'ffffffff-0000-1111-2222-333333333333';
const slotId = '77777777-0000-1111-2222-333333333333';
const salonRows = { rows: [{ id: salonId }] };
const serviceRows = { rows: [{ id: serviceId }] };
const slotRow = { id: slotId, start_time: '2027-01-15T09:00:00.000Z' };
const validBody = { date: '2027-01-15', time: '10:00' };

const request = (db, { params, body = validBody } = {}) => ({
  user: { id: userId, role: 'salon_manager' },
  params: { serviceId, slotId, ...params },
  body,
  db,
});

const databaseError = (code) => Object.assign(new Error('constraint violation'), { code });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createSlot', () => {
  it('creates the slot for a service of the signed-in manager salon', async () => {
    const db = mockDb(salonRows, serviceRows, { rows: [slotRow] });
    const res = mockRes();

    await createSlot(request(db), res);

    const [serviceSql, serviceParams] = db.query.mock.calls[1];
    const [insertSql, insertParams] = db.query.mock.calls[2];
    expect(db.query.mock.calls[0][1]).toEqual([userId]);
    expect(serviceSql).toContain('salon_id = $2');
    expect(serviceParams).toEqual([serviceId, salonId]);
    expect(insertSql).toContain('INSERT INTO availability_slot');
    expect(insertSql).toContain('AT TIME ZONE $3 > NOW()');
    expect(insertParams).toEqual([serviceId, '2027-01-15 10:00', 'Europe/Ljubljana']);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ message: 'Slot created successfully', slot: slotRow });
  });

  it('returns 403 when the user is not a manager with a salon', async () => {
    const db = mockDb({ rows: [] });
    const res = mockRes();

    await createSlot(request(db), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Only a salon manager with a salon can manage services' });
  });

  it.each(['abc', '-'.repeat(36)])('returns 400 when the service id is %s', async (invalidId) => {
    const db = mockDb(salonRows);
    const res = mockRes();

    await createSlot(request(db, { params: { serviceId: invalidId } }), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Invalid service ID' });
  });

  it.each([undefined, '', 20270115, '15. 1. 2027', '2027-02-30', '2027-13-01', '0000-01-01', '2027-01-15T10:00'])(
    'returns 400 when date is %s',
    async (date) => {
      const db = mockDb(salonRows);
      const res = mockRes();

      await createSlot(request(db, { body: { ...validBody, date } }), res);

      expect(db.query).toHaveBeenCalledTimes(1);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: 'date must be a valid date in YYYY-MM-DD format' });
    }
  );

  it.each([undefined, '', 10, '9:00', '24:00', '10:60', '10:00:00'])('returns 400 when time is %s', async (time) => {
    const db = mockDb(salonRows);
    const res = mockRes();

    await createSlot(request(db, { body: { ...validBody, time } }), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'time must be a valid time in HH:MM format' });
  });

  it('returns 400 when the request has no body', async () => {
    const res = mockRes();

    await createSlot({ ...request(mockDb(salonRows)), body: undefined }, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('returns 400 when the slot is not in the future', async () => {
    const res = mockRes();

    await createSlot(request(mockDb(salonRows, serviceRows, { rows: [] })), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Slot must be in the future' });
  });

  it('returns 404 when the service does not belong to the manager salon', async () => {
    const db = mockDb(salonRows, { rows: [] });
    const res = mockRes();

    await createSlot(request(db), res);

    expect(db.query).toHaveBeenCalledTimes(2);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Service not found' });
  });

  it.each([
    ['23505', 409, 'This slot already exists for the service'],
    ['23503', 404, 'Service not found'],
  ])('maps database error %s to status %i', async (code, status, message) => {
    const res = mockRes();

    await createSlot(request(mockDb(salonRows, serviceRows, databaseError(code))), res);

    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith({ message });
  });

  it('returns 500 when the database query fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = mockRes();

    await createSlot(request(mockDb(salonRows, serviceRows, new Error('db down'))), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'Internal server error' });
    expect(consoleError).toHaveBeenCalledWith('createSlot error:', expect.any(Error));
  });
});

describe('deleteSlot', () => {
  it('deletes the slot only within the service and salon of the signed-in manager', async () => {
    const db = mockDb(salonRows, { rows: [{ id: slotId }] });
    const res = mockRes();

    await deleteSlot(request(db), res);

    const [deleteSql, deleteParams] = db.query.mock.calls[1];
    expect(db.query.mock.calls[0][1]).toEqual([userId]);
    expect(deleteSql).toContain('DELETE FROM availability_slot');
    expect(deleteSql).toContain('a.service_id = $2');
    expect(deleteSql).toContain('sv.salon_id = $3');
    expect(deleteParams).toEqual([slotId, serviceId, salonId]);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ message: 'Slot deleted successfully' });
  });

  it('returns 403 when the user is not a manager with a salon', async () => {
    const db = mockDb({ rows: [] });
    const res = mockRes();

    await deleteSlot(request(db), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it.each([
    [{ serviceId: 'abc' }, 'Invalid service ID'],
    [{ slotId: 'abc' }, 'Invalid slot ID'],
  ])('returns 400 for invalid params %o', async (params, message) => {
    const db = mockDb(salonRows);
    const res = mockRes();

    await deleteSlot(request(db, { params }), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message });
  });

  it('returns 404 when no matching slot exists', async () => {
    const res = mockRes();

    await deleteSlot(request(mockDb(salonRows, { rows: [] })), res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Slot not found' });
  });

  it('returns 500 when the database query fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = mockRes();

    await deleteSlot(request(mockDb(new Error('db down'))), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(consoleError).toHaveBeenCalledWith('deleteSlot error:', expect.any(Error));
  });
});
