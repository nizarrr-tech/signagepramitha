import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray, IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateUserDto {
  @ApiProperty({ example: 'operator@clinic.id' })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 6 })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({ example: 'Budi Operator' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @ApiPropertyOptional({ description: 'Only super admin may override tenantId' })
  @IsOptional()
  @IsString()
  tenantId?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  roleIds?: string[];
}

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AssignRolesDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  roleIds: string[];
}

export class ChangePasswordDto {
  @ApiProperty() @IsString() oldPassword: string;
  @ApiProperty({ minLength: 6 }) @IsString() @MinLength(6) newPassword: string;
}

export class ScreenAccessItemDto {
  @ApiProperty({ enum: ['SCREEN', 'GROUP'] })
  @IsIn(['SCREEN', 'GROUP'])
  scopeType: 'SCREEN' | 'GROUP';

  @ApiProperty()
  @IsString()
  targetId: string;
}

export class SetUserScreenAccessDto {
  @ApiProperty({ type: [ScreenAccessItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScreenAccessItemDto)
  items: ScreenAccessItemDto[];
}
