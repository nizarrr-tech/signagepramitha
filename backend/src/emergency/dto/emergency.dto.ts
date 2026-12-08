import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString, IsIn, IsInt, IsObject, IsOptional, IsString, MaxLength, Min, MinLength,
} from 'class-validator';
import { PaginationDto } from '../../common/pagination.dto';

export class CreateEmergencyOverrideDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(150) title: string;

  @ApiProperty({ enum: ['ALL', 'GROUP', 'SCREEN'], default: 'ALL' })
  @IsIn(['ALL', 'GROUP', 'SCREEN'])
  targetType: 'ALL' | 'GROUP' | 'SCREEN';

  @ApiPropertyOptional() @IsOptional() @IsString() targetId?: string | null;
  @ApiProperty({ default: 'text' }) @IsString() widgetKey: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) @IsObject() config: Record<string, any>;
  @ApiPropertyOptional({ default: 100 }) @IsOptional() @IsInt() @Min(1) priority?: number;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startsAt?: string;
  @ApiProperty() @IsDateString() expiresAt: string;
}

export class EmergencyQueryDto extends PaginationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() activeOnly?: string;
}
