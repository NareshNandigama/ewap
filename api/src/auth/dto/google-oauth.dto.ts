import { IsString, Length, Matches } from 'class-validator';

export class GoogleOAuthStartDto {
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  state!: string;

  @Matches(/^[A-Za-z0-9_-]{43}$/)
  challenge!: string;

  @Matches(/^[A-Za-z0-9_-]{43}$/)
  nonce!: string;
}

export class GoogleOAuthExchangeDto {
  @IsString()
  @Length(1, 4096)
  code!: string;

  @Matches(/^[A-Za-z0-9_-]{43}$/)
  verifier!: string;

  @Matches(/^[A-Za-z0-9_-]{43}$/)
  nonce!: string;
}
