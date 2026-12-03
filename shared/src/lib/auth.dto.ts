import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
export class LoginDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
  @IsString() @MinLength(1) @MaxLength(128) password!: string;
}
export class SignupDto extends LoginDto {
  @IsString() @MinLength(8) @MaxLength(128) declare password: string;
  @IsOptional() @IsString() @MaxLength(255) fullName?: string;
}
export class RefreshDto {
  @IsString() @MinLength(32) @MaxLength(128) refreshToken!: string;
}
