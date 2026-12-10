import {
  IsEnum,
  IsInt,
  IsNumber,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { SupplyCategory } from '../supply-category';

export class CreateSupplyItemDto {
  @IsString()
  @Length(1, 60)
  name!: string;

  @IsEnum(SupplyCategory)
  category!: SupplyCategory;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitPrice!: number;

  @IsInt()
  @Min(0)
  @Max(999)
  minStock!: number;
}
