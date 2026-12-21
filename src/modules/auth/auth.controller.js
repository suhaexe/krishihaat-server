import { fromNodeHeaders } from 'better-auth/node';
import { getAuth } from '../../config/betterAuth.js';
import { User } from '../user/user.model.js';
import { signAuthToken } from '../../utils/jwt.js';

export async function issueJwtFromSession(req, res, next) {
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user?.email) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: No active BetterAuth session found',
      });
    }

    const dbUser = await User.findOne({ email: session.user.email }).lean();
    if (!dbUser) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: User record not found',
      });
    }

    const token = signAuthToken({
      email: dbUser.email,
      role: dbUser.role,
    });

    return res.status(200).json({
      success: true,
      token,
      user: dbUser,
    });
  } catch (err) {
    return next(err);
  }
}