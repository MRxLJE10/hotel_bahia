import { IsInt, IsUUID, Max, Min } from 'class-validator';

export class CreateConsumptionDto {
  @IsUUID()
  itemId!: string;

  @IsInt()
  @Min(1)
  @Max(50)
  quantity!: number;
}
