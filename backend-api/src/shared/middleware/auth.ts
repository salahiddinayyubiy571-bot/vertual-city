import type { NextFunction, Request, Response } from 'express';
import { firebaseAuth } from '../../config/firebase.js';
import type { UserRole } from '../types/economy.js';

export interface AuthenticatedUser {
  uid: string;
  email: string | null;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

const VALID_ROLES = new Set<UserRole>(['player', 'moderator', 'admin']);

function parseRole(claim: unknown): UserRole {
  if (typeof claim === 'string' && VALID_ROLES.has(claim as UserRole)) {
    return claim as UserRole;
  }
  return 'player';
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Bearer token required' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: empty token' });
    return;
  }

  try {
    const decoded = await firebaseAuth.verifyIdToken(token, true);
    req.user = {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : null,
      role: parseRole(decoded.role),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized: invalid or expired token' });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  const allowed = new Set<UserRole>(allowedRoles);
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!allowed.has(req.user.role)) {
      res.status(403).json({ error: 'Forbidden: insufficient role' });
      return;
    }
    next();
  };
}
