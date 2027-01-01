import { describe, expect, it } from 'vitest';
import { mergeSettingsByKey } from './cloudSync';

describe('unión de ajustes al sincronizar', () => {
  it('gana, clave a clave, el ajuste cambiado más tarde', () => {
    const local = { 'gamehome.kit.v1.trio': 'kit-nuevo-con-imagenes', otro: 'L', __settings_updated_at: JSON.stringify({ 'gamehome.kit.v1.trio': '2027-01-01T10:00:00Z', otro: '2026-01-01T00:00:00Z' }) };
    const remote = { 'gamehome.kit.v1.trio': 'kit-viejo', otro: 'R', __settings_updated_at: JSON.stringify({ 'gamehome.kit.v1.trio': '2026-12-01T10:00:00Z', otro: '2026-06-01T00:00:00Z' }) };
    const m = mergeSettingsByKey(local, remote, true);
    expect(m['gamehome.kit.v1.trio']).toBe('kit-nuevo-con-imagenes');
    expect(m.otro).toBe('R');
    expect(JSON.parse(m.__settings_updated_at!)['gamehome.kit.v1.trio']).toBe('2027-01-01T10:00:00Z');
  });
  it('sin fechas se mantiene el criterio anterior', () => {
    expect(mergeSettingsByKey({ a: 'L' }, { a: 'R' }, true).a).toBe('R');
    expect(mergeSettingsByKey({ a: 'L' }, { a: 'R' }, false).a).toBe('L');
    expect(mergeSettingsByKey({ a: 'L' }, {}, true).a).toBe('L');
  });
});
