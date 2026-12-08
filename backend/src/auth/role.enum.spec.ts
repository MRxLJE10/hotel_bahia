import { isStaff, Role } from './role.enum';

describe('isStaff', () => {
  it('reconoce al personal del hotel', () => {
    expect(isStaff(Role.Recepcionista)).toBe(true);
    expect(isStaff(Role.Administrador)).toBe(true);
    expect(isStaff(Role.Huesped)).toBe(false);
  });
});
