import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, MaxLength, Min, MinLength,
} from 'class-validator';
import { PaginationDto } from '../../common/pagination.dto';

export class CreateScreenGroupDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(120) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignedLayoutId?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isVideoWall?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) wallRows?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) wallCols?: number;
}

export class UpdateScreenGroupDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignedLayoutId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isVideoWall?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) wallRows?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) wallCols?: number;
}

export class AssignGroupLayoutDto {
  @ApiProperty() @IsString() layoutId: string;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() applyToScreens?: boolean;
}

export class CreateScreenDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(120) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) location?: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() groupId?: string | null;
  @ApiPropertyOptional({ default: 1920 }) @IsOptional() @IsInt() @Min(100) width?: number;
  @ApiPropertyOptional({ default: 1080 }) @IsOptional() @IsInt() @Min(100) height?: number;
  @ApiPropertyOptional({ enum: ['LANDSCAPE', 'PORTRAIT'], default: 'LANDSCAPE' })
  @IsOptional() @IsIn(['LANDSCAPE', 'PORTRAIT'])
  orientation?: 'LANDSCAPE' | 'PORTRAIT';
  @ApiPropertyOptional({ default: 'Asia/Jakarta' }) @IsOptional() @IsString() timezone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignedLayoutId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) wallRow?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) wallCol?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) bezelPx?: number;
}

export class UpdateScreenDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) location?: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() groupId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(100) width?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(100) height?: number;
  @ApiPropertyOptional({ enum: ['LANDSCAPE', 'PORTRAIT'] })
  @IsOptional() @IsIn(['LANDSCAPE', 'PORTRAIT'])
  orientation?: 'LANDSCAPE' | 'PORTRAIT';
  @ApiPropertyOptional() @IsOptional() @IsString() timezone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignedLayoutId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) wallRow?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) wallCol?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) bezelPx?: number;
}

export class AssignScreenLayoutDto {
  @ApiPropertyOptional() @IsOptional() @IsString() layoutId: string | null;
}

export class ScreenQueryDto extends PaginationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() groupId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() orientation?: string;
}

export class RequestPairingCodeDto {
  @ApiPropertyOptional() @IsOptional() @IsObject() meta?: Record<string, any>;
}

export class PairDeviceDto {
  @ApiProperty({ example: 'AB12CD' })
  @IsString()
  @MinLength(4)
  @MaxLength(16)
  code: string;

  @ApiProperty()
  @IsString()
  screenId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  label?: string;
}

export class DeviceHeartbeatDto {
  @ApiPropertyOptional() @IsOptional() @IsString() appVersion?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) width?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) height?: number;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional() @IsObject()
  currentPlaying?: Record<string, any>;
}

export class DeviceErrorDto {
  @ApiProperty() @IsString() message: string;
  @ApiPropertyOptional() @IsOptional() @IsString() stack?: string;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional() @IsObject()
  context?: Record<string, any>;
}
