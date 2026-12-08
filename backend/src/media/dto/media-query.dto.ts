import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsIn, IsString } from 'class-validator';
import { PaginationDto } from '../../common/pagination.dto';

export class MediaQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ['VIDEO', 'IMAGE', 'PDF'] })
  @IsOptional()
  @IsIn(['VIDEO', 'IMAGE', 'PDF'])
  type?: 'VIDEO' | 'IMAGE' | 'PDF';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  folder?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tag?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;
}
