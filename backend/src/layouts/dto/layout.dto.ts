import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsObject, IsOptional,
  IsString, Max, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';
import { PaginationDto } from '../../common/pagination.dto';

export class LayoutZoneDto {
  @ApiProperty() @IsString() id: string;
  @ApiProperty() @IsString() name: string;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsNumber() @Min(0) @Max(100)
  x: number;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsNumber() @Min(0) @Max(100)
  y: number;

  @ApiProperty({ minimum: 0.1, maximum: 100 })
  @IsNumber() @Min(0.1) @Max(100)
  width: number;

  @ApiProperty({ minimum: 0.1, maximum: 100 })
  @IsNumber() @Min(0.1) @Max(100)
  height: number;

  @ApiProperty({ default: 1 })
  @IsInt() @Min(0)
  zIndex: number;

  @ApiPropertyOptional() @IsOptional() @IsString() background?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() border?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) radius?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) @Max(1) opacity?: number;

  @ApiPropertyOptional({ enum: ['cover', 'contain', 'fill'] })
  @IsOptional()
  @IsIn(['cover', 'contain', 'fill'])
  fitMode?: 'cover' | 'contain' | 'fill';

  @ApiPropertyOptional() @IsOptional() @IsString() widgetType?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() playlistId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsObject() config?: Record<string, any>;
}

export class CreateLayoutDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(120) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) description?: string;
  @ApiPropertyOptional({ default: 1920 }) @IsOptional() @IsInt() @Min(100) @Max(16000) canvasWidth?: number;
  @ApiPropertyOptional({ default: 1080 }) @IsOptional() @IsInt() @Min(100) @Max(16000) canvasHeight?: number;

  @ApiPropertyOptional({ enum: ['LANDSCAPE', 'PORTRAIT'], default: 'LANDSCAPE' })
  @IsOptional() @IsIn(['LANDSCAPE', 'PORTRAIT'])
  orientation?: 'LANDSCAPE' | 'PORTRAIT';

  @ApiPropertyOptional({ default: false }) @IsOptional() @IsBoolean() isTemplate?: boolean;

  @ApiProperty({ type: [LayoutZoneDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LayoutZoneDto)
  zones: LayoutZoneDto[];

  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;
}

export class UpdateLayoutDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) description?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(100) @Max(16000) canvasWidth?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(100) @Max(16000) canvasHeight?: number;
  @ApiPropertyOptional({ enum: ['LANDSCAPE', 'PORTRAIT'] })
  @IsOptional() @IsIn(['LANDSCAPE', 'PORTRAIT'])
  orientation?: 'LANDSCAPE' | 'PORTRAIT';
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isTemplate?: boolean;
  @ApiPropertyOptional({ enum: ['DRAFT', 'PENDING_REVIEW', 'PUBLISHED'] })
  @IsOptional() @IsIn(['DRAFT', 'PENDING_REVIEW', 'PUBLISHED'])
  status?: string;

  @ApiPropertyOptional({ type: [LayoutZoneDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LayoutZoneDto)
  zones?: LayoutZoneDto[];

  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;
}

export class CloneLayoutDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
}

export class LayoutQueryDto extends PaginationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() isTemplate?: string;
  @ApiPropertyOptional({ enum: ['LANDSCAPE', 'PORTRAIT'] })
  @IsOptional() @IsIn(['LANDSCAPE', 'PORTRAIT'])
  orientation?: 'LANDSCAPE' | 'PORTRAIT';
}
