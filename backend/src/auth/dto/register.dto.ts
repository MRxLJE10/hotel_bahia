import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

// Registro público: siempre crea un Huésped.
export class RegisterDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @IsEmail()
  @MaxLength(120)
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;
}
