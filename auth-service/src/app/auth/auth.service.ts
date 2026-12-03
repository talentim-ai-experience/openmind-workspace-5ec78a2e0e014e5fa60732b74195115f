import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { LoginDto, SignupDto } from '@openmind/shared';
import type { AuthServerSession } from '@openmind/shared';
import { AuthUserEntity } from './entities/user.entity';
import { CredentialEntity } from './entities/credential.entity';
import { RefreshTokenEntity } from './entities/refresh-token.entity';
import { PasswordHasherService } from './password-hasher.service';
import { TokenService } from '@openmind/shared/auth-token';
import type { SessionContext } from './auth.types';
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(AuthUserEntity)
    private readonly usersRepository: Repository<AuthUserEntity>,
    @InjectRepository(CredentialEntity)
    private readonly credentialsRepository: Repository<CredentialEntity>,
    @InjectRepository(RefreshTokenEntity)
    private readonly refreshTokensRepository: Repository<RefreshTokenEntity>,
    private readonly dataSource: DataSource,
    private readonly passwordHasherService: PasswordHasherService,
    private readonly tokenService: TokenService,
  ) {}
  async signup(dto: SignupDto, context: SessionContext) {
    const passwordHash = await this.passwordHasherService.hash(dto.password);
    let user: AuthUserEntity;
    try {
      user = await this.dataSource.transaction(async (manager) => {
        const user = await manager.save(
          AuthUserEntity,
          manager.create(AuthUserEntity, {
            email: dto.email.toLowerCase().trim(),
            fullName: dto.fullName?.trim() || null,
            isActive: true,
          }),
        );
        await manager.save(
          CredentialEntity,
          manager.create(CredentialEntity, { userId: user.id, passwordHash }),
        );
        return user;
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505')
        throw new ConflictException(
          'An account with this email already exists.',
        );
      throw error;
    }
    return this.createAuthenticatedSession(user, context);
  }
  async login(dto: LoginDto, context: SessionContext) {
    const user = await this.usersRepository.findOneBy({
      email: dto.email.toLowerCase().trim(),
    });
    const credential =
      user && (await this.credentialsRepository.findOneBy({ userId: user.id }));
    if (
      !user?.isActive ||
      !credential ||
      !(await this.passwordHasherService.verify(
        credential.passwordHash,
        dto.password,
      ))
    ) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    return this.createAuthenticatedSession(user, context);
  }
  async refresh(refreshToken: string, context: SessionContext) {
    // Commit replay revocation even when the request is rejected; lock rotation atomically.
    const session = await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(RefreshTokenEntity);
      const token = await repository
        .createQueryBuilder('token')
        .setLock('pessimistic_write')
        .where('token.tokenHash = :hash', {
          hash: this.tokenService.hashRefreshToken(refreshToken),
        })
        .getOne();
      if (!token) return null;
      const user = await manager.findOneBy(AuthUserEntity, {
        id: token.userId,
      });
      if (token.revokedAt || token.expiresAt <= new Date() || !user?.isActive) {
        await repository
          .createQueryBuilder()
          .update()
          .set({ revokedAt: new Date() })
          .where('user_id = :id', { id: token.userId })
          .execute();
        return null;
      }
      token.revokedAt = new Date();
      await repository.save(token);
      return this.createAuthenticatedSession(user, context, repository);
    });
    if (!session) throw new UnauthorizedException('Refresh token is invalid.');
    return session;
  }
  async logout(refreshToken: string | null) {
    if (!refreshToken) return;
    await this.refreshTokensRepository.update(
      { tokenHash: this.tokenService.hashRefreshToken(refreshToken) },
      { revokedAt: new Date() },
    );
  }
  async verify(accessToken: string) {
    let claims;
    try {
      claims = await this.tokenService.verifyAccessToken(accessToken);
    } catch {
      throw new UnauthorizedException('Access token is invalid.');
    }
    const user = await this.usersRepository.findOneBy({
      id: claims.sub,
      isActive: true,
    });
    if (!user) throw new UnauthorizedException('Access token is invalid.');
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
    };
  }
  async createAuthenticatedSession(
    user: AuthUserEntity,
    context: SessionContext,
    repository = this.refreshTokensRepository,
  ): Promise<AuthServerSession> {
    if (!user.isActive)
      throw new UnauthorizedException('Account access has been disabled.');
    const accessToken = await this.tokenService.createAccessToken(user);
    const rawRefreshToken = this.tokenService.generateRefreshToken();
    const accessTokenExpiresAt = this.tokenService.getAccessTokenExpiryDate();
    const refreshTokenExpiresAt = this.tokenService.getRefreshTokenExpiryDate();
    await repository.save(
      repository.create({
        userId: user.id,
        tokenHash: this.tokenService.hashRefreshToken(rawRefreshToken),
        expiresAt: refreshTokenExpiresAt,
        userAgent: context.userAgent?.slice(0, 512) ?? null,
        ipAddress: context.ipAddress?.slice(0, 128) ?? null,
      }),
    );
    return {
      accessToken,
      accessTokenExpiresAt: accessTokenExpiresAt.toISOString(),
      refreshToken: rawRefreshToken,
      refreshTokenExpiresAt: refreshTokenExpiresAt.toISOString(),
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
      },
    };
  }
}
