import {
  IsOptional, IsArray, IsString, IsUrl, MaxLength,
  ValidateNested, IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ScheduleRowDto {
  @IsString() @MaxLength(100) poli: string;
  @IsString() @MaxLength(200) dokter: string;
  @IsString() @MaxLength(50)  jam: string;
}

export class UpdateContentDto {
  @IsOptional() @IsArray() @IsString({ each: true })
  videoUrls?: string[];

  @IsOptional() @IsArray() @IsString({ each: true })
  slideUrls?: string[];

  @IsOptional() @IsString() @MaxLength(2000)
  runningText?: string;

  @IsOptional() @IsArray() @ValidateNested({ each: true })
  @Type(() => ScheduleRowDto)
  scheduleTable?: ScheduleRowDto[];

  @IsOptional() @IsString()
  backgroundUrl?: string;

  @IsOptional() @IsObject()
  layoutConfig?: Record<string, any>;

  @IsOptional() @IsString() @MaxLength(200)
  clinicName?: string;

  @IsOptional() @IsString() @MaxLength(20)
  themeColor?: string;
}
