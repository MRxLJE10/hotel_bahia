import { IsInt, Max, Min } from 'class-validator';

// Reposición: deja la existencia del ítem en la cantidad indicada.
export class SetStockDto {
  @IsInt()
  @Min(0)
  @Max(999)
  quantity!: number;
}
