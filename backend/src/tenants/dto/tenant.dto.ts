import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PaginationDto } from '../../common/pagination.dto';

export class CreateTenantDto {
  @ApiProperty({ example: 'CLINIC_A' })
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'id must contain only letters, numbers, underscores, or hyphens' })
  id: string;

  @ApiPropertyOptional({ example: 'Klinik Cabang A' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ example: 'Klinik Cabang A' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  description?: string;

  @ApiPropertyOptional({ example: 'clinic-a' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  slug?: string;
}

export class UpdateTenantDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class TenantQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;
}
