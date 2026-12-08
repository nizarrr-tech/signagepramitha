import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';
import { PaginationDto } from '../../common/pagination.dto';

export class TimeSlotDto {
  @ApiProperty({ example: '08:00' }) @IsString() start: string;
  @ApiProperty({ example: '17:00' }) @IsString() end: string;
}

export class ScheduleRuleDto {
  @ApiPropertyOptional({ example: '2026-01-01' }) @IsOptional() @IsString() startDate?: string;
  @ApiPropertyOptional({ example: '2026-12-31' }) @IsOptional() @IsString() endDate?: string;
  @ApiPropertyOptional({ type: [Number], example: [1, 2, 3, 4, 5] })
  @IsOptional() @IsArray() daysOfWeek?: number[];
  @ApiPropertyOptional({ type: [TimeSlotDto] })
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => TimeSlotDto)
  timeSlots?: TimeSlotDto[];
}

export class PlaylistItemDto {
  @ApiProperty() @IsString() widgetKey: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) @IsObject() config: Record<string, any>;
  @ApiPropertyOptional({ default: 10 }) @IsOptional() @IsInt() @Min(1) durationSec?: number;
  @ApiPropertyOptional({ enum: ['fade', 'slide', 'cut'], default: 'fade' })
  @IsOptional() @IsIn(['fade', 'slide', 'cut']) transition?: string;
  @ApiPropertyOptional({ type: ScheduleRuleDto })
  @IsOptional() @ValidateNested() @Type(() => ScheduleRuleDto)
  schedule?: ScheduleRuleDto | null;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() isEnabled?: boolean;
}

export class CreatePlaylistDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(120) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) description?: string;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() loop?: boolean;
  @ApiPropertyOptional({ enum: ['fade', 'slide', 'cut'], default: 'fade' })
  @IsOptional() @IsIn(['fade', 'slide', 'cut']) defaultTransition?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fallbackWidgetKey?: string | null;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true }) @IsOptional() @IsObject() fallbackConfig?: Record<string, any> | null;
  @ApiPropertyOptional({ type: ScheduleRuleDto }) @IsOptional() @ValidateNested() @Type(() => ScheduleRuleDto)
  schedule?: ScheduleRuleDto | null;
  @ApiPropertyOptional({ type: [PlaylistItemDto] })
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => PlaylistItemDto)
  items?: PlaylistItemDto[];
}

export class UpdatePlaylistDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) description?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() loop?: boolean;
  @ApiPropertyOptional({ enum: ['fade', 'slide', 'cut'] }) @IsOptional() @IsIn(['fade', 'slide', 'cut']) defaultTransition?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fallbackWidgetKey?: string | null;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true }) @IsOptional() @IsObject() fallbackConfig?: Record<string, any> | null;
  @ApiPropertyOptional({ type: ScheduleRuleDto }) @IsOptional() @ValidateNested() @Type(() => ScheduleRuleDto)
  schedule?: ScheduleRuleDto | null;
  @ApiPropertyOptional({ type: [PlaylistItemDto] })
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => PlaylistItemDto)
  items?: PlaylistItemDto[];
}

export class PlaylistQueryDto extends PaginationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
}

export class ResolvePlaylistPreviewDto {
  @ApiPropertyOptional() @IsOptional() @IsString() screenId?: string;
  @ApiPropertyOptional({ example: 'Asia/Jakarta' }) @IsOptional() @IsString() timezone?: string;
  @ApiPropertyOptional({ example: '2026-12-08T09:00:00Z' }) @IsOptional() @IsString() at?: string;
  @ApiPropertyOptional({ default: false }) @IsOptional() @IsBoolean() publishedOnly?: boolean;
}
