import {
  Controller,
  Get,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TokenService } from '@openmind/shared/auth-token';
import { UserEntity } from './user.entity';
@Controller('me')
export class UsersController {
  constructor(
    private readonly tokens: TokenService,
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}
  @Get() async me(@Headers('authorization') token = '') {
    try {
      const claims = await this.tokens.verifyAccessToken(
        token.replace(/^Bearer /, ''),
      );
      const user = await this.users.findOneBy({
        id: claims.sub,
        isActive: true,
      });
      if (!user) throw new Error('Inactive user');
      return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
      };
    } catch {
      throw new UnauthorizedException('Access token is invalid.');
    }
  }
}
