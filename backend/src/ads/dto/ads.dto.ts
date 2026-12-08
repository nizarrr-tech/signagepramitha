import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray, IsDateString, IsIn, IsInt, IsObject, IsOptional, IsString, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';
import { PaginationDto } from '../../common/pagination.dto';
import { TimeSlotDto } from '../../playlists/dto/playlist.dto';

export class CreateAdvertiserDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(150) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contactName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contactEmail?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contactPhone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() billingAddress?: string;
}

export class UpdateAdvertiserDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) @MaxLength(150) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contactName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contactEmail?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contactPhone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() billingAddress?: string;
}

export class CreateCampaignDto {
  @ApiProperty() @IsString() advertiserId: string;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(150) name: string;
  @ApiPropertyOptional({ default: 0 }) @IsOptional() @IsInt() @Min(0) budgetCents?: number;
  @ApiPropertyOptional({ default: 'IDR' }) @IsOptional() @IsString() currency?: string;
}

export class UpdateCampaignDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) @MaxLength(150) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) budgetCents?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
}

export class CreateCreativeDto {
  @ApiProperty() @IsString() campaignId: string;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(150) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() mediaId?: string | null;
  @ApiPropertyOptional({ default: 'image' }) @IsOptional() @IsString() widgetKey?: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) @IsObject() config: Record<string, any>;
  @ApiPropertyOptional({ default: 15 }) @IsOptional() @IsInt() @Min(1) durationSec?: number;
}

export class CreatePlacementDto {
  @ApiProperty() @IsString() campaignId: string;
  @ApiProperty() @IsString() creativeId: string;
  @ApiProperty({ enum: ['ALL', 'GROUP', 'SCREEN'], default: 'ALL' })
  @IsIn(['ALL', 'GROUP', 'SCREEN']) targetType: 'ALL' | 'GROUP' | 'SCREEN';
  @ApiPropertyOptional() @IsOptional() @IsString() targetId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() layoutId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() zoneId?: string | null;
  @ApiProperty({ example: '2026-12-01' }) @IsString() startDate: string;
  @ApiProperty({ example: '2026-12-31' }) @IsString() endDate: string;
  @ApiPropertyOptional({ type: [Number] }) @IsOptional() @IsArray() daysOfWeek?: number[];
  @ApiPropertyOptional({ type: [TimeSlotDto] })
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => TimeSlotDto)
  timeSlots?: TimeSlotDto[];
  @ApiPropertyOptional({ default: 15 }) @IsOptional() @IsInt() @Min(1) durationSec?: number;
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @IsInt() @Min(1) frequency?: number;
  @ApiPropertyOptional({ enum: ['EVERY_N_ITEMS', 'EVERY_N_MINUTES', 'FIXED_TIME'], default: 'EVERY_N_ITEMS' })
  @IsOptional() @IsIn(['EVERY_N_ITEMS', 'EVERY_N_MINUTES', 'FIXED_TIME'])
  rotationRule?: 'EVERY_N_ITEMS' | 'EVERY_N_MINUTES' | 'FIXED_TIME';
  @ApiPropertyOptional({ default: 10 }) @IsOptional() @IsInt() priority?: number;
  @ApiPropertyOptional({ default: 0 }) @IsOptional() @IsInt() @Min(0) pricePerPlayCents?: number;
  @ApiPropertyOptional({ default: 0 }) @IsOptional() @IsInt() @Min(0) flatPriceCents?: number;
}

export class UpdatePlacementDto {
  @ApiPropertyOptional({ enum: ['ALL', 'GROUP', 'SCREEN'] })
  @IsOptional() @IsIn(['ALL', 'GROUP', 'SCREEN']) targetType?: 'ALL' | 'GROUP' | 'SCREEN';
  @ApiPropertyOptional() @IsOptional() @IsString() targetId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() layoutId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() zoneId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() startDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() endDate?: string;
  @ApiPropertyOptional({ type: [Number] }) @IsOptional() @IsArray() daysOfWeek?: number[];
  @ApiPropertyOptional({ type: [TimeSlotDto] })
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => TimeSlotDto)
  timeSlots?: TimeSlotDto[];
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) durationSec?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) frequency?: number;
  @ApiPropertyOptional({ enum: ['EVERY_N_ITEMS', 'EVERY_N_MINUTES', 'FIXED_TIME'] })
  @IsOptional() @IsIn(['EVERY_N_ITEMS', 'EVERY_N_MINUTES', 'FIXED_TIME'])
  rotationRule?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() priority?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) pricePerPlayCents?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) flatPriceCents?: number;
  @ApiPropertyOptional() @IsOptional() @IsIn(['draft', 'scheduled', 'active', 'paused', 'expired']) status?: string;
}

export class PlacementQueryDto extends PaginationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() approvalStatus?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() advertiserId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() campaignId?: string;
}

export class ProofOfPlayItemDto {
  @ApiProperty() @IsString() eventId: string;
  @ApiPropertyOptional() @IsOptional() @IsString() placementId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() creativeId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() playlistItemId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() zoneId?: string;
  @ApiProperty() @IsDateString() playedAt: string;
  @ApiPropertyOptional({ default: 0 }) @IsOptional() @IsInt() @Min(0) durationSec?: number;
}

export class ProofOfPlayBatchDto {
  @ApiPropertyOptional() @IsOptional() @IsString() screenId?: string;
  @ApiProperty({ type: [ProofOfPlayItemDto] })
  @IsArray() @ValidateNested({ each: true }) @Type(() => ProofOfPlayItemDto)
  events: ProofOfPlayItemDto[];
}

export class BillingQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() advertiserId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() from?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() to?: string;
}
