import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ReceptionService } from '../reception/reception.service';
import { Reservation } from '../reservations/entities/reservation.entity';
import { ReservationStatus } from '../reservations/reservation-status';
import { SuppliesService } from '../supplies/supplies.service';
import { AccountService } from './account.service';

const NOW = new Date('2027-02-12T17:00:00Z');

describe('AccountService', () => {
  const reservation = {
    id: 'res1',
    code: 'BAH-AAAAAA',
    roomId: 'r1',
    guestId: 'g1',
    status: ReservationStatus.EnCurso,
    checkIn: '2027-02-10',
    checkOut: '2027-02-12',
    guests: 2,
    nights: 2,
    total: 200000,
    cancellationFee: 0,
    cancelledAt: null,
    checkedInAt: NOW,
    checkedOutAt: null,
    createdAt: NOW,
    room: { id: 'r1', number: '101', roomType: { name: 'Doble' } },
    guest: { id: 'g1', fullName: 'Ana Pérez', email: 'ana@correo.co' },
  } as unknown as Reservation;
  let reservations: { findOne: jest.Mock };
  let service: AccountService;

  beforeEach(() => {
    reservations = { findOne: jest.fn().mockResolvedValue(reservation) };
    const supplies = {
      consumptionsOf: jest.fn().mockResolvedValue({
        reservationId: 'res1',
        items: [
          {
            id: 'c1',
            item: { id: 'i1', name: 'Cerveza' },
            quantity: 2,
            unitPrice: 9000,
            total: 18000,
            createdAt: NOW,
          },
        ],
        total: 18000,
      }),
    };
    const reception = { roomChanges: jest.fn().mockResolvedValue([]) };
    service = new AccountService(
      reservations as unknown as Repository<Reservation>,
      supplies as unknown as SuppliesService,
      reception as unknown as ReceptionService,
      () => NOW,
    );
  });

  it('arma la cuenta con hospedaje y consumos', async () => {
    const account = await service.account('res1');
    expect(account.total).toBe(218000);
    expect(account.reservation.room).toEqual({
      id: 'r1',
      number: '101',
      type: 'Doble',
    });
    expect(account.issuedAt).toBe(NOW);
  });

  it('genera el PDF con el código de la reserva', async () => {
    const { code, file } = await service.pdf('res1');
    expect(code).toBe('BAH-AAAAAA');
    expect(file.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('responde 404 si la reserva no existe', async () => {
    reservations.findOne.mockResolvedValue(null);
    await expect(service.account('x')).rejects.toThrow(NotFoundException);
  });
});
