import { findManagerSalon } from './service.controller.js';

const SALON_TIME_ZONE = 'Europe/Ljubljana';
const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^[1-9]\d{3}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function validateSlotBody(body) {
  const { date, time } = body ?? {};
  if (!isValidDate(date)) return { error: 'date must be a valid date in YYYY-MM-DD format' };
  if (typeof time !== 'string' || !TIME_PATTERN.test(time)) {
    return { error: 'time must be a valid time in HH:MM format' };
  }
  return { value: `${date} ${time}` };
}

export const createSlot = async function (req, res) {
  const { serviceId } = req.params;

  try {
    const salon = await findManagerSalon(req);
    if (!salon) {
      return res.status(403).json({ message: 'Only a salon manager with a salon can manage services' });
    }

    if (!UUID_PATTERN.test(serviceId)) {
      return res.status(400).json({ message: 'Invalid service ID' });
    }
    const { error, value } = validateSlotBody(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const service = await req.db.query(
      `SELECT id FROM service WHERE id = $1 AND salon_id = $2`,
      [serviceId, salon.id]
    );
    if (!service.rows.length) {
      return res.status(404).json({ message: 'Service not found' });
    }

    const result = await req.db.query(
      `INSERT INTO availability_slot (service_id, start_time)
       SELECT $1::uuid, $2::timestamp AT TIME ZONE $3
       WHERE $2::timestamp AT TIME ZONE $3 > NOW()
       RETURNING id, start_time`,
      [serviceId, value, SALON_TIME_ZONE]
    );
    if (!result.rows.length) {
      return res.status(400).json({ message: 'Slot must be in the future' });
    }

    return res.status(201).json({ message: 'Slot created successfully', slot: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'This slot already exists for the service' });
    }
    if (error.code === '23503') {
      return res.status(404).json({ message: 'Service not found' });
    }
    console.error('createSlot error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const deleteSlot = async function (req, res) {
  const { serviceId, slotId } = req.params;

  try {
    const salon = await findManagerSalon(req);
    if (!salon) {
      return res.status(403).json({ message: 'Only a salon manager with a salon can manage services' });
    }

    if (!UUID_PATTERN.test(serviceId)) {
      return res.status(400).json({ message: 'Invalid service ID' });
    }
    if (!UUID_PATTERN.test(slotId)) {
      return res.status(400).json({ message: 'Invalid slot ID' });
    }

    const result = await req.db.query(
      `DELETE FROM availability_slot a
       USING service sv
       WHERE a.id = $1 AND a.service_id = $2 AND sv.id = a.service_id AND sv.salon_id = $3
       RETURNING a.id`,
      [slotId, serviceId, salon.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ message: 'Slot not found' });
    }

    return res.status(200).json({ message: 'Slot deleted successfully' });
  } catch (error) {
    console.error('deleteSlot error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};
