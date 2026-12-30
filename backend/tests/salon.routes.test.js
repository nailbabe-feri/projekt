import { describe, it, expect } from 'vitest';
import router from '../src/routes/salon.routes.js';
import authenticateToken from '../src/middleware/auth.middleware.js';
import { getSalonProfile } from '../src/controllers/salon.controller.js';
import { createService, getMySalonServices } from '../src/controllers/service.controller.js';
import { createSlot, deleteSlot } from '../src/controllers/slot.controller.js';

const findRoute = (method, path) =>
  router.stack.findIndex((layer) => layer.route?.path === path && layer.route.methods[method]);

describe('salon routes', () => {
  it('protects GET /:id with authenticateToken and handles it with getSalonProfile', () => {
    const layer = router.stack[findRoute('get', '/:id')];

    expect(layer).toBeDefined();
    const handlers = layer.route.stack.map((entry) => entry.handle);
    expect(handlers[0]).toBe(authenticateToken);
    expect(handlers.at(-1)).toBe(getSalonProfile);
  });

  it('registers GET /:id after the static GET routes', () => {
    const paramIndex = findRoute('get', '/:id');

    for (const path of ['/my-salon', '/all', '/find-salon', '/categories', '/regions', '/get-categories', '/my-salon/services']) {
      const staticIndex = findRoute('get', path);
      expect(staticIndex, path).toBeGreaterThan(-1);
      expect(staticIndex, path).toBeLessThan(paramIndex);
    }
  });

  it.each([
    ['get', '/my-salon/services', getMySalonServices],
    ['post', '/my-salon/services', createService],
    ['post', '/my-salon/services/:serviceId/slots', createSlot],
    ['delete', '/my-salon/services/:serviceId/slots/:slotId', deleteSlot],
  ])('protects %s %s with authenticateToken', (method, path, controller) => {
    const layer = router.stack[findRoute(method, path)];

    expect(layer).toBeDefined();
    const handlers = layer.route.stack.map((entry) => entry.handle);
    expect(handlers[0]).toBe(authenticateToken);
    expect(handlers.at(-1)).toBe(controller);
  });
});
