import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { isValidObjectId } from 'mongoose';
import type { Role } from '@ruya/shared';
import { UserModel } from '../models/User';
import { AppError } from '../utils/AppError';

export const AUTH_COOKIE = 'ruya_token';

export interface AuthUser {
  id: string;
  role: Role;
  adminUserId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser, secret: string, expiresInDays: number, tokenVersion = 0) {
  return jwt.sign(
    { role: user.role, tv: tokenVersion, ...(user.adminUserId ? { adminUserId: user.adminUserId } : {}) },
    secret,
    { subject: user.id, expiresIn: `${expiresInDays}d` },
  );
}

/**
 * Verifies the session cookie, then checks the account still exists, is not closed and has not
 * been signed out everywhere since the token was issued. One indexed lookup per request.
 */
export function requireAuth(secret: string): RequestHandler {
  return async (req, _res, next) => {
    const token = req.cookies?.[AUTH_COOKIE];
    if (!token) return next(AppError.unauthenticated());
    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    } catch {
      return next(AppError.unauthenticated());
    }
    // A session token names its user and has no audience; this keeps a signup draft from passing as one.
    if (!payload.sub || payload.aud || !isValidObjectId(payload.sub)) return next(AppError.unauthenticated());
    try {
      const account = await UserModel.findById(payload.sub).select('role tokenVersion deletedAt').lean();
      if (!account || account.deletedAt || (account.tokenVersion ?? 0) !== (payload.tv ?? 0)) {
        return next(AppError.unauthenticated());
      }
      req.user = {
        id: payload.sub,
        role: account.role as Role,
        ...(typeof payload.adminUserId === 'string' ? { adminUserId: payload.adminUserId } : {}),
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Signs the account out on every device: all tokens issued so far stop working. */
export async function revokeSessions(userId: string) {
  await UserModel.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}

export async function currentTokenVersion(userId: string) {
  const account = await UserModel.findById(userId).select('tokenVersion').lean();
  return account?.tokenVersion ?? 0;
}

/** US-03: a child account calling a parent-only endpoint gets 403. */
export function requireRole(...roles: readonly Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(AppError.unauthenticated());
    if (!roles.includes(req.user.role)) return next(AppError.forbidden());
    next();
  };
}

export function requireAdmin(allowedUserIds: readonly string[]): RequestHandler {
  return (req, _res, next) => {
    const userId = req.user?.adminUserId;
    if (!userId || userId !== req.user?.id || !allowedUserIds.includes(userId)) {
      return next(AppError.forbidden());
    }
    next();
  };
}

export const SIGNUP_COOKIE = 'ruya_signup';

/**
 * What a newcomer proved before creating an account: an email (from a link or Google),
 * a phone number (from a code) and/or a Google account. Signed, short-lived, httpOnly.
 */
export interface SignupDraft {
  email?: string;
  emailVerified: boolean;
  name?: string;
  phone?: string;
  googleId?: string;
}

export function signSignupDraft(draft: SignupDraft, secret: string, ttlMinutes: number) {
  return jwt.sign({ draft }, secret, { audience: 'signup', expiresIn: `${ttlMinutes}m` });
}

export function readSignupDraft(token: string | undefined, secret: string): SignupDraft | null {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, secret, { audience: 'signup', algorithms: ['HS256'] }) as jwt.JwtPayload;
    return payload.draft as SignupDraft;
  } catch {
    return null;
  }
}
