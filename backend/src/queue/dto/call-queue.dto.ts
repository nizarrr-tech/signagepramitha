import { IsInt, IsIn, IsOptional, IsString, Min, Max, MaxLength } from 'class-validator';

export class CallQueueDto {
  @IsInt() @Min(1) @Max(5)
  slotNumber: number;

  @IsIn(['next', 'repeat', 'manual'])
  action: 'next' | 'repeat' | 'manual';

  @IsOptional() @IsString() @MaxLength(20)
  number?: string;
}

export class UpdateLoketDto {
  @IsInt() @Min(1) @Max(5)
  slotNumber: number;

  @IsString() @MaxLength(100)
  loketName: string;
}
