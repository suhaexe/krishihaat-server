import * as userService from './user.service.js';

export async function getMe(req, res) {
  res.status(200).json({
    success: true,
    user: req.dbUser,
  });
}

export async function updateProfile(req, res, next) {
  try {
    const updatedUser = await userService.updateMyProfile(req.user.email, req.body);
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: updatedUser,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminUsers(req, res, next) {
  try {
    const users = await userService.listAllUsers(req.query.role);
    res.status(200).json({
      success: true,
      users,
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleOperatorVerification(req, res, next) {
  try {
    const updatedUser = await userService.setOperatorVerification(
      req.params.id,
      req.body.isVerified
    );
    res.status(200).json({
      success: true,
      message: updatedUser.isVerified
        ? 'Operator verified successfully'
        : 'Operator unverified successfully',
      user: updatedUser,
    });
  } catch (err) {
    next(err);
  }
}