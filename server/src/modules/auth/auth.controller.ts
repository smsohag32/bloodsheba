import type { CookieOptions, Request, Response } from 'express';
import { sendCreated, sendOk } from '../../common/http.js';
import type { AuthService, SessionMeta } from './auth.service.js';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  RequestOtpInput,
  ResetPasswordInput,
  VerifyOtpInput,
} from './auth.schema.js';

export interface AuthCookieConfig {
  name: string;
  secure: boolean;
  domain?: string;
}

function getSessionMeta(req: Request): SessionMeta {
  return {
    userAgent: req.header('user-agent')?.slice(0, 255) ?? null,
    ipAddress: req.ip ?? null,
  };
}

export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly cookieCfg: AuthCookieConfig,
  ) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.register(req.body as RegisterInput, getSessionMeta(req));
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    sendCreated(res, {
      user: result.user,
      accessToken: result.accessToken,
    });
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body as LoginInput, getSessionMeta(req));
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    sendOk(res, {
      user: result.user,
      accessToken: result.accessToken,
    });
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const cookieToken = req.cookies?.[this.cookieCfg.name] as string | undefined;
    try {
      const result = await this.authService.refresh(cookieToken, getSessionMeta(req));
      this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
      sendOk(res, {
        user: result.user,
        accessToken: result.accessToken,
      });
    } catch (err) {
      this.clearRefreshCookie(res);
      throw err;
    }
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    const cookieToken = req.cookies?.[this.cookieCfg.name] as string | undefined;
    await this.authService.logout(cookieToken);
    this.clearRefreshCookie(res);
    sendOk(res, { loggedOut: true });
  };

  logoutAll = async (req: Request, res: Response): Promise<void> => {
    await this.authService.logoutAll(req.auth!.userId);
    this.clearRefreshCookie(res);
    sendOk(res, { loggedOut: true });
  };

  me = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.getCurrentUser(req.auth!.userId);
    sendOk(res, { user });
  };

  changePassword = async (req: Request, res: Response): Promise<void> => {
    await this.authService.changePassword(req.auth!.userId, req.body as ChangePasswordInput);
    this.clearRefreshCookie(res);
    sendOk(res, { changed: true });
  };

  requestOtp = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.requestOtp(req.body as RequestOtpInput);
    sendOk(res, {
      sent: true,
      ...(result.expiresAt ? { expiresAt: result.expiresAt.toISOString() } : {}),
    });
  };

  verifyOtp = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.verifyOtp(req.body as VerifyOtpInput);
    sendOk(res, result);
  };

  resetPassword = async (req: Request, res: Response): Promise<void> => {
    await this.authService.resetPassword(req.body as ResetPasswordInput);
    this.clearRefreshCookie(res);
    sendOk(res, { reset: true });
  };

  private baseCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.cookieCfg.secure,
      sameSite: 'lax',
      path: '/api/v1/auth',
      ...(this.cookieCfg.domain ? { domain: this.cookieCfg.domain } : {}),
    };
  }

  private setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
    res.cookie(this.cookieCfg.name, token, {
      ...this.baseCookieOptions(),
      expires: expiresAt,
    });
  }

  private clearRefreshCookie(res: Response): void {
    res.clearCookie(this.cookieCfg.name, this.baseCookieOptions());
  }
}
