import { Body, Controller, Get, HttpCode, HttpException, Post, Req, Res, UnauthorizedException } from '@nestjs/common'
import type { Request, Response } from 'express'
import { checkCredentials, COOKIE_NAME, hasSession, issueSession, SESSION_HOURS } from './session'

const MAX_FAILURES = 8
const WINDOW_MS = 10 * 60_000

@Controller('api/auth')
export class AuthController {
  private readonly failures = new Map<string, { count: number; until: number }>()

  @Post('login')
  @HttpCode(200)
  login(@Body() body: { email?: unknown; password?: unknown } | undefined, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const ip = req.ip ?? ''
    const now = Date.now()
    for (const [key, value] of this.failures) if (value.until < now) this.failures.delete(key)
    const entry = this.failures.get(ip) ?? { count: 0, until: now + WINDOW_MS }
    if (entry.count >= MAX_FAILURES) throw new HttpException('Sai quá nhiều lần, vui lòng thử lại sau 10 phút', 429)

    const { email, password } = body ?? {}
    if (typeof email !== 'string' || typeof password !== 'string' || !checkCredentials(email, password)) {
      this.failures.set(ip, { ...entry, count: entry.count + 1 })
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng')
    }
    this.failures.delete(ip)
    res.cookie(COOKIE_NAME, issueSession(), { ...this.cookie(), maxAge: SESSION_HOURS * 3_600_000 })
    return { ok: true }
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(COOKIE_NAME, this.cookie())
    return { ok: true }
  }

  @Get('me')
  me(@Req() req: Request) {
    return { authenticated: hasSession(req) }
  }

  private cookie() {
    return { httpOnly: true, sameSite: 'strict', path: '/', secure: process.env.NODE_ENV === 'production' } as const
  }
}
