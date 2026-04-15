/**
 * Authentication Routes
 * NIST SP 800-171 Compliant Authentication Endpoints
 *
 * Implements:
 * - IA-2: Authentication
 * - IA-5: Authentication Mechanisms
 * - AC-2: Account Management
 */

const express = require('express');
const router = express.Router();
const {
  accountManager,
  auditLogger,
  jwtManager,
  rbacManager
} = require('../../middleware/nistCompliance');
const { authenticate, authorize } = require('../../middleware/nistCompliance');
const { User } = require('../database/models');
const { Sequelize } = require('sequelize');

// Case-insensitive userId lookup helper
const userIdWhere = (userId) => Sequelize.where(
  Sequelize.fn('LOWER', Sequelize.col('userId')),
  userId.toLowerCase()
);

/**
 * POST /api/auth/register
 * Register new user account (admin only)
 * AC-2: Account Management
 */
router.post('/register', authenticate, async (req, res) => {
  try {
    // Only admins can create users
    const requestingUser = await User.findOne({ where: userIdWhere(req.securityContext.userId) });
    if (!requestingUser || requestingUser.role !== 'admin') {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Only administrators can create user accounts'
      });
    }

    const { userId, password, email, role = 'viewer' } = req.body;

    if (!userId || !password || !email) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['userId', 'password', 'email']
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Check if account already exists
    const existing = await User.findOne({ where: userIdWhere(userId) });
    if (existing) {
      return res.status(409).json({
        error: 'Account already exists',
        message: `User ${userId} is already registered`
      });
    }

    // Validate password
    const validation = accountManager.validatePassword(password);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Password policy violation',
        details: validation.errors
      });
    }

    // Hash password and create user
    const { hash, salt, iterations } = accountManager.hashPassword(password);
    const user = await User.create({
      userId,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      passwordIterations: iterations,
      role,
      accountStatus: 'active',
    });

    rbacManager.assignRole(userId, role);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      userId,
      email,
      role,
    });
  } catch (error) {
    res.status(400).json({
      error: 'Registration failed',
      message: error.message,
    });
  }
});

/**
 * POST /api/auth/login
 * Authenticate user and return JWT token
 * IA-2: Authentication
 */
router.post('/login', async (req, res) => {
  try {
    const { userId, password } = req.body;

    if (!userId || !password) {
      return res.status(400).json({
        error: 'Missing credentials',
        required: ['userId', 'password']
      });
    }

    // Get account from database (case-insensitive)
    const user = await User.findOne({ where: userIdWhere(userId) });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check account status
    if (user.accountStatus === 'locked') {
      // Auto-unlock after 30 minutes
      if (user.lockedAt && (Date.now() - new Date(user.lockedAt).getTime()) > 30 * 60 * 1000) {
        await user.update({ accountStatus: 'active', failedLoginAttempts: 0, lockedAt: null });
      } else {
        return res.status(403).json({
          error: 'Account locked',
          message: 'Too many failed login attempts. Please try again later.',
        });
      }
    }

    // Verify password
    const passwordValid = accountManager.verifyPassword(
      password,
      user.passwordHash,
      user.passwordSalt,
      user.passwordIterations
    );

    if (!passwordValid) {
      const attempts = user.failedLoginAttempts + 1;
      const updates = { failedLoginAttempts: attempts };
      if (attempts >= 5) {
        updates.accountStatus = 'locked';
        updates.lockedAt = new Date();
      }
      await user.update(updates);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Record successful login
    await user.update({
      failedLoginAttempts: 0,
      lastLoginAt: new Date(),
      lockedAt: null,
    });

    // Get user permissions
    rbacManager.assignRole(userId, user.role);
    const permissions = rbacManager.getUserPermissions(userId);

    // Generate tokens
    const accessToken = jwtManager.generateToken(userId, {
      role: user.role,
      permissions,
      email: user.email
    });

    const refreshToken = jwtManager.generateRefreshToken(userId);

    res.json({
      success: true,
      message: 'Login successful',
      accessToken,
      refreshToken,
      expiresIn: 3600,
      user: {
        userId,
        email: user.email,
        role: user.role,
        permissions
      },
    });
  } catch (error) {
    res.status(500).json({
      error: 'Login failed',
      message: error.message,
    });
  }
});

/**
 * POST /api/auth/refresh
 * Refresh access token using refresh token
 */
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({ error: 'Missing refresh token' });
    }

    const decoded = jwtManager.verifyToken(refreshToken);

    if (decoded.type !== 'refresh') {
      return res.status(401).json({
        error: 'Invalid token type',
        message: 'Expected refresh token'
      });
    }

    // Look up user to get current role/permissions
    const user = await User.findOne({ where: userIdWhere(decoded.userId) });
    if (!user || user.accountStatus !== 'active') {
      return res.status(401).json({ error: 'Account not found or inactive' });
    }

    rbacManager.assignRole(user.userId, user.role);
    const permissions = rbacManager.getUserPermissions(user.userId);

    const newAccessToken = jwtManager.generateToken(decoded.userId, {
      role: user.role,
      permissions,
      email: user.email
    });

    res.json({
      success: true,
      accessToken: newAccessToken,
      expiresIn: 3600,
    });
  } catch (error) {
    res.status(401).json({
      error: 'Token refresh failed',
      message: error.message,
    });
  }
});

/**
 * POST /api/auth/logout
 * Logout user and revoke tokens
 */
router.post('/logout', authenticate, async (req, res) => {
  try {
    const { accessToken, refreshToken } = req.body;

    if (accessToken) jwtManager.revokeToken(accessToken);
    if (refreshToken) jwtManager.revokeToken(refreshToken);

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Logout failed',
      message: error.message,
    });
  }
});

/**
 * POST /api/auth/change-password
 * Change user password
 */
router.post('/change-password', authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.securityContext.userId;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['currentPassword', 'newPassword']
      });
    }

    const user = await User.findOne({ where: userIdWhere(userId) });
    if (!user) {
      return res.status(404).json({ error: 'Account not found' });
    }

    // Verify current password
    const passwordValid = accountManager.verifyPassword(
      currentPassword,
      user.passwordHash,
      user.passwordSalt,
      user.passwordIterations
    );

    if (!passwordValid) {
      return res.status(401).json({ error: 'Invalid current password' });
    }

    // Validate new password
    const validation = accountManager.validatePassword(newPassword);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Password policy violation',
        details: validation.errors
      });
    }

    // Hash and update
    const { hash, salt, iterations } = accountManager.hashPassword(newPassword);
    await user.update({
      passwordHash: hash,
      passwordSalt: salt,
      passwordIterations: iterations,
      passwordChangedAt: new Date(),
    });

    res.json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Password change failed',
      message: error.message,
    });
  }
});

/**
 * GET /api/auth/me
 * Get current user info
 */
router.get('/me', authenticate, async (req, res) => {
  try {
    const userId = req.securityContext.userId;
    const user = await User.findOne({ where: userIdWhere(userId), attributes: ['userId', 'email', 'role', 'lastLoginAt'] });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get user info', message: error.message });
  }
});

/**
 * GET /api/auth/users
 * List all users (admin only)
 */
router.get('/users', authenticate, async (req, res) => {
  try {
    const requestingUser = await User.findOne({ where: userIdWhere(req.securityContext.userId) });
    if (!requestingUser || requestingUser.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden', message: 'Admin access required' });
    }

    const users = await User.findAll({
      attributes: ['userId', 'email', 'role', 'accountStatus', 'lastLoginAt', 'createdAt'],
      order: [['createdAt', 'ASC']],
    });

    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ error: 'Failed to list users', message: error.message });
  }
});

/**
 * DELETE /api/auth/users/:userId
 * Delete a user (admin only, cannot delete self)
 */
router.delete('/users/:userId', authenticate, async (req, res) => {
  try {
    const requestingUser = await User.findOne({ where: userIdWhere(req.securityContext.userId) });
    if (!requestingUser || requestingUser.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden', message: 'Admin access required' });
    }

    const { userId } = req.params;

    if (userId.toLowerCase() === req.securityContext.userId.toLowerCase()) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    const user = await User.findOne({ where: userIdWhere(userId) });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    await user.destroy();
    res.json({ success: true, message: `User "${userId}" deleted` });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete user', message: error.message });
  }
});

module.exports = router;
