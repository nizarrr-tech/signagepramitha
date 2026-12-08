import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

export class SetSettingDto {
  @ApiProperty()
  @IsString()
  value: string;

  @ApiPropertyOptional({ enum: ['STRING', 'NUMBER', 'BOOLEAN', 'JSON'] })
  @IsOptional()
  @IsIn(['STRING', 'NUMBER', 'BOOLEAN', 'JSON'])
  type?: 'STRING' | 'NUMBER' | 'BOOLEAN' | 'JSON';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}
