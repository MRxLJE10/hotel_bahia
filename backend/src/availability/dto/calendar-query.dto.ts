import { Matches } from 'class-validator';

export class CalendarQueryDto {
  // Mes del calendario en formato YYYY-MM, por ejemplo 2027-06.
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'month debe tener el formato YYYY-MM',
  })
  month!: string;
}
