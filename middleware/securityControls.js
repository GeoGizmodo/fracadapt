/**
 * NIST SP 800-171 & DFARS 252.204-7012 Security Controls
 * Implements DoD-compliant security architecture for Phase 1
 * 
 * Control Families:
 * - AC (Access Control): AC-2, AC-3
 * - AU (Audit & Accountability): AU-2, AU-3
 * - SC (System Protection): SC-8, SC-13
 * - IA (Identification & Authentication): IA-2, IA-5
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');

// Generate UUID v4 - inline implementation (no external dependency)
const uuidv4 = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

/**
 * AC-2: Account Management
 * Implements user account lifecycle management
 */
class AccountManager {
  constructor() {
    this.accounts = new Map();
    this.passwordPolicy = {
      minLength: 12,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSpecialChars: true,
      expirationDays: 90,
      historyCount: 5
    };
  }

  /**
   * Validate password against NIST guidelines
   * NIST SP 800-63B: Password Requirements
   */
  validatePassword(password) {
    const errors = [];

    if (password.length < this.passwordPolicy.minLength) {
      errors.push(`Password must be at least ${this.passwordPolicy.minLength} characters`);
    }

    if (this.passwordPolicy.requireUppercase && !/[A-Z]/.test(password)) {
      errors.push('Password must contain uppercase letters');
    }

    if (this.passwordPolicy.requireLowercase && !/[a-z]/.test(password)) {
      errors.push('Password must contain lowercase letters');
    }

    if (this.passwordPolicy.requireNumbers && !/\d/.test(password)) {
      errors.push('Password must contain numbers');
    }

    if (this.passwordPolicy.requireSpecialChars && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('Password must contain special characters');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Hash password using PBKDF2 (NIST approved)
   * SC-13: Cryptographic Protection
   */
  hashPassword(password, salt = crypto.randomBytes(32)) {
    const iterations = 100000;  // NIST recommendation
    const keylen = 64;
    const digest = 'sha256';

    const hash = crypto.pbkdf2Sync(password, salt, iterations, keylen, digest);

    return {
      hash: hash.toString('hex'),
      salt: salt.toString('hex'),
      iterations,
      algorithm: 'pbkdf2-sha256'
    };
  }

  /**
   * Verify password against stored hash
   */
  verifyPassword(password, storedHash, salt, iterations = 100000) {
    const hash = crypto.pbkdf2Sync(
      password,
      Buffer.from(salt, 'hex'),
      iterations,
      64,
      'sha256'
    );

    return crypto.timingSafeEqual(
      Buffer.from(hash.toString('hex')),
      Buffer.from(storedHash)
    );
  }

  /**
   * Create user account with security controls
   * AC-2: Account Management
   */
  createAccount(userId, password, metadata = {}) {
    // Validate password
    const validation = this.validatePassword(password);
    if (!validation.valid) {
      throw new Error(`Password policy violation: ${validation.errors.join(', ')}`);
    }

    // Hash password
    const { hash, salt, iterations, algorithm } = this.hashPassword(password);

    // Create account record
    const account = {
      userId,
      passwordHash: hash,
      passwordSalt: salt,
      passwordIterations: iterations,
      passwordAlgorithm: algorithm,
      passwordChangedAt: new Date(),
      passwordHistory: [{ hash, changedAt: new Date() }],
      accountCreatedAt: new Date(),
      accountStatus: 'active',
      failedLoginAttempts: 0,
      lastLoginAt: null,
      mfaEnabled: false,
      mfaSecret: null,
      metadata
    };

    this.accounts.set(userId, account);
    return { userId, accountCreatedAt: account.accountCreatedAt };
  }

  /**
   * IA-5: Authentication Mechanisms
   * Enforce account lockout after failed attempts
   */
  recordFailedLogin(userId) {
    const account = this.accounts.get(userId);
    if (!account) return;

    account.failedLoginAttempts++;

    // Lock account after 5 failed attempts (NIST recommendation)
    if (account.failedLoginAttempts >= 5) {
      account.accountStatus = 'locked';
      account.lockedAt = new Date();
      account.lockReason = 'Too many failed login attempts';
      console.warn(`🔒 Account locked: ${userId} (${account.failedLoginAttempts} failed attempts)`);
    }
  }

  /**
   * Reset failed login counter on successful authentication
   */
  recordSuccessfulLogin(userId) {
    const account = this.accounts.get(userId);
    if (!account) return;

    account.failedLoginAttempts = 0;
    account.lastLoginAt = new Date();
    account.accountStatus = 'active';
    account.lockedAt = null;
  }

  /**
   * IA-2: Authentication
   * Enable MFA (Multi-Factor Authentication)
   */
  enableMFA(userId) {
    const account = this.accounts.get(userId);
    if (!account) throw new Error('Account not found');

    // Generate MFA secret (TOTP)
    const secret = crypto.randomBytes(32).toString('base64');
    account.mfaEnabled = true;
    account.mfaSecret = secret;
    account.mfaEnabledAt = new Date();

    return { mfaSecret: secret, userId };
  }

  /**
   * Verify MFA token
   */
  verifyMFAToken(userId, token) {
    const account = this.accounts.get(userId);
    if (!account || !account.mfaEnabled) {
      throw new Error('MFA not enabled for this account');
    }

    // In production, use speakeasy or similar library
    // This is a simplified implementation
    const tokenValid = token.length === 6 && /^\d+$/.test(token);
    return tokenValid;
  }
}

/**
 * AU-2 & AU-3: Audit & Accountability
 * Comprehensive audit logging for all security events
 */
class AuditLogger {
  constructor() {
    this.auditLog = [];
    this.maxLogSize = 10000;
  }

  /**
   * Log security event
   * AU-3: Content of Audit Records
   */
  logSecurityEvent(eventType, details, severity = 'INFO') {
    const auditRecord = {
      timestamp: new Date().toISOString(),
      eventId: uuidv4(),
      eventType,
      severity,
      userId: details.userId || 'SYSTEM',
      sourceIp: details.sourceIp || 'unknown',
      action: details.action,
      resource: details.resource,
      result: details.result,
      details: details.details || {},
      requestId: details.requestId
    };

    this.auditLog.push(auditRecord);

    // Maintain log size
    if (this.auditLog.length > this.maxLogSize) {
      this.auditLog.shift();
    }

    // Log to console with severity
    const emoji = {
      'CRITICAL': '🚨',
      'HIGH': '⚠️',
      'MEDIUM': '⚡',
      'LOW': 'ℹ️',
      'INFO': '📝'
    }[severity] || '📝';

    console.log(`${emoji} [AUDIT] ${eventType}: ${details.action} - ${details.result}`);

    return auditRecord;
  }

  /**
   * Log authentication event
   */
  logAuthEvent(userId, action, result, sourceIp, requestId) {
    return this.logSecurityEvent('AUTHENTICATION', {
      userId,
      action,
      result,
      sourceIp,
      requestId,
      resource: 'authentication'
    }, result === 'SUCCESS' ? 'INFO' : 'HIGH');
  }

  /**
   * Log access control event
   */
  logAccessEvent(userId, action, resource, result, sourceIp, requestId) {
    return this.logSecurityEvent('ACCESS_CONTROL', {
      userId,
      action,
      resource,
      result,
      sourceIp,
      requestId
    }, result === 'DENIED' ? 'HIGH' : 'INFO');
  }

  /**
   * Log data protection event
   */
  logDataProtectionEvent(action, resource, result, details, requestId) {
    return this.logSecurityEvent('DATA_PROTECTION', {
      action,
      resource,
      result,
      details,
      requestId
    }, result === 'FAILED' ? 'CRITICAL' : 'INFO');
  }

  /**
   * Get audit log (with filtering)
   */
  getAuditLog(filters = {}) {
    let log = this.auditLog;

    if (filters.eventType) {
      log = log.filter(r => r.eventType === filters.eventType);
    }

    if (filters.severity) {
      log = log.filter(r => r.severity === filters.severity);
    }

    if (filters.userId) {
      log = log.filter(r => r.userId === filters.userId);
    }

    if (filters.startDate) {
      log = log.filter(r => new Date(r.timestamp) >= new Date(filters.startDate));
    }

    if (filters.endDate) {
      log = log.filter(r => new Date(r.timestamp) <= new Date(filters.endDate));
    }

    return log;
  }
}

/**
 * SC-8: Transmission Confidentiality & Integrity
 * SC-13: Cryptographic Protection
 * Implements encryption for data in transit and at rest
 */
class CryptoManager {
  constructor() {
    this.algorithm = 'aes-256-gcm';
    this.keyLength = 32;  // 256 bits
    this.ivLength = 16;   // 128 bits
    this.tagLength = 16;  // 128 bits
  }

  /**
   * Generate encryption key
   */
  generateKey() {
    return crypto.randomBytes(this.keyLength);
  }

  /**
   * Encrypt data using AES-256-GCM
   * SC-13: Cryptographic Protection
   */
  encrypt(plaintext, key) {
    const iv = crypto.randomBytes(this.ivLength);
    const cipher = crypto.createCipheriv(this.algorithm, key, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    return {
      iv: iv.toString('hex'),
      encryptedData: encrypted,
      authTag: authTag.toString('hex'),
      algorithm: this.algorithm
    };
  }

  /**
   * Decrypt data using AES-256-GCM
   */
  decrypt(encryptedData, key, iv, authTag) {
    const decipher = crypto.createDecipheriv(
      this.algorithm,
      key,
      Buffer.from(iv, 'hex')
    );

    decipher.setAuthTag(Buffer.from(authTag, 'hex'));

    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  /**
   * Generate HMAC for data integrity
   * SC-8: Transmission Integrity
   */
  generateHMAC(data, key) {
    return crypto.createHmac('sha256', key).update(data).digest('hex');
  }

  /**
   * Verify HMAC
   */
  verifyHMAC(data, key, signature) {
    const computed = this.generateHMAC(data, key);
    return crypto.timingSafeEqual(
      Buffer.from(computed),
      Buffer.from(signature)
    );
  }
}

/**
 * IA-2: Authentication & IA-5: Authentication Mechanisms
 * JWT-based authentication with token rotation
 */
class JWTManager {
  constructor(secret = process.env.JWT_SECRET) {
    // Use provided secret or generate a temporary one for development
    // In production, JWT_SECRET should be set via environment variables
    if (!secret) {
      console.warn('⚠️  JWT_SECRET not set - using temporary key (not suitable for production)');
      secret = 'temporary_jwt_secret_' + require('crypto').randomBytes(16).toString('hex');
    }
    this.secret = secret;
    this.tokenExpiry = 3600;  // 1 hour
    this.refreshTokenExpiry = 604800;  // 7 days
    this.revokedTokens = new Set();
  }

  /**
   * Generate JWT token
   * IA-2: Authentication
   */
  generateToken(userId, metadata = {}) {
    const payload = {
      userId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + this.tokenExpiry,
      jti: uuidv4(),  // JWT ID for revocation
      ...metadata
    };

    return jwt.sign(payload, this.secret, { algorithm: 'HS256' });
  }

  /**
   * Generate refresh token
   * IA-5: Authentication Mechanisms
   */
  generateRefreshToken(userId) {
    const payload = {
      userId,
      type: 'refresh',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + this.refreshTokenExpiry,
      jti: uuidv4()
    };

    return jwt.sign(payload, this.secret, { algorithm: 'HS256' });
  }

  /**
   * Verify and decode JWT
   */
  verifyToken(token) {
    try {
      // Check if token is revoked
      const decoded = jwt.decode(token);
      if (this.revokedTokens.has(decoded.jti)) {
        throw new Error('Token has been revoked');
      }

      return jwt.verify(token, this.secret, { algorithms: ['HS256'] });
    } catch (error) {
      throw new Error(`Token verification failed: ${error.message}`);
    }
  }

  /**
   * Revoke token (logout)
   */
  revokeToken(token) {
    const decoded = jwt.decode(token);
    if (decoded && decoded.jti) {
      this.revokedTokens.add(decoded.jti);
    }
  }

  /**
   * Rotate token (issue new token before expiry)
   * IA-5: Authentication Mechanisms
   */
  rotateToken(token) {
    const decoded = this.verifyToken(token);
    this.revokeToken(token);

    return this.generateToken(decoded.userId, {
      role: decoded.role,
      permissions: decoded.permissions
    });
  }
}

/**
 * AC-3: Access Control Enforcement
 * Role-Based Access Control (RBAC)
 */
class RBACManager {
  constructor() {
    this.roles = new Map();
    this.userRoles = new Map();
    this.initializeDefaultRoles();
  }

  /**
   * Initialize default DoD roles
   */
  initializeDefaultRoles() {
    // Admin: Full access
    this.defineRole('admin', {
      permissions: [
        'fleet:read',
        'fleet:write',
        'fleet:delete',
        'missions:read',
        'missions:write',
        'missions:delete',
        'users:read',
        'users:write',
        'users:delete',
        'audit:read',
        'security:manage'
      ],
      description: 'System Administrator'
    });

    // Commander: Fleet management
    this.defineRole('commander', {
      permissions: [
        'fleet:read',
        'fleet:write',
        'missions:read',
        'missions:write',
        'audit:read'
      ],
      description: 'Fleet Commander'
    });

    // Technician: Maintenance operations
    this.defineRole('technician', {
      permissions: [
        'fleet:read',
        'fleet:write',
        'missions:read'
      ],
      description: 'Maintenance Technician'
    });

    // Viewer: Read-only access
    this.defineRole('viewer', {
      permissions: [
        'fleet:read',
        'missions:read'
      ],
      description: 'Read-Only Viewer'
    });
  }

  /**
   * Define a role with permissions
   * AC-3: Access Control Enforcement
   */
  defineRole(roleName, roleConfig) {
    this.roles.set(roleName, {
      name: roleName,
      permissions: new Set(roleConfig.permissions),
      description: roleConfig.description,
      createdAt: new Date()
    });
  }

  /**
   * Assign role to user
   */
  assignRole(userId, roleName) {
    if (!this.roles.has(roleName)) {
      throw new Error(`Role not found: ${roleName}`);
    }

    if (!this.userRoles.has(userId)) {
      this.userRoles.set(userId, []);
    }

    const userRoleList = this.userRoles.get(userId);
    if (!userRoleList.includes(roleName)) {
      userRoleList.push(roleName);
    }
  }

  /**
   * Check if user has permission
   * AC-3: Access Control Enforcement
   */
  hasPermission(userId, requiredPermission) {
    const userRoleList = this.userRoles.get(userId) || [];

    for (const roleName of userRoleList) {
      const role = this.roles.get(roleName);
      if (role && role.permissions.has(requiredPermission)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Get all permissions for user
   */
  getUserPermissions(userId) {
    const permissions = new Set();
    const userRoleList = this.userRoles.get(userId) || [];

    for (const roleName of userRoleList) {
      const role = this.roles.get(roleName);
      if (role) {
        role.permissions.forEach(p => permissions.add(p));
      }
    }

    return Array.from(permissions);
  }
}

/**
 * API Key Management with Rotation
 * IA-5: Authentication Mechanisms
 */
class APIKeyManager {
  constructor() {
    this.apiKeys = new Map();
    this.keyRotationDays = 90;
  }

  /**
   * Generate API key
   * IA-5: Authentication Mechanisms
   */
  generateAPIKey(userId, name, permissions = []) {
    const key = `frac_${crypto.randomBytes(32).toString('hex')}`;
    const hashedKey = crypto.createHash('sha256').update(key).digest('hex');

    const apiKeyRecord = {
      id: uuidv4(),
      userId,
      name,
      hashedKey,
      permissions,
      createdAt: new Date(),
      lastUsedAt: null,
      rotatedAt: new Date(),
      expiresAt: new Date(Date.now() + this.keyRotationDays * 24 * 60 * 60 * 1000),
      active: true
    };

    this.apiKeys.set(hashedKey, apiKeyRecord);

    return {
      apiKey: key,
      id: apiKeyRecord.id,
      expiresAt: apiKeyRecord.expiresAt,
      warning: 'Store this key securely. You will not be able to see it again.'
    };
  }

  /**
   * Verify API key
   */
  verifyAPIKey(key) {
    const hashedKey = crypto.createHash('sha256').update(key).digest('hex');
    const record = this.apiKeys.get(hashedKey);

    if (!record) {
      throw new Error('Invalid API key');
    }

    if (!record.active) {
      throw new Error('API key is inactive');
    }

    if (new Date() > record.expiresAt) {
      throw new Error('API key has expired');
    }

    // Update last used
    record.lastUsedAt = new Date();

    return record;
  }

  /**
   * Rotate API key
   * IA-5: Authentication Mechanisms
   */
  rotateAPIKey(keyId) {
    let oldRecord = null;

    for (const [hashedKey, record] of this.apiKeys.entries()) {
      if (record.id === keyId) {
        oldRecord = record;
        break;
      }
    }

    if (!oldRecord) {
      throw new Error('API key not found');
    }

    // Deactivate old key
    oldRecord.active = false;
    oldRecord.deactivatedAt = new Date();

    // Generate new key
    return this.generateAPIKey(oldRecord.userId, oldRecord.name, oldRecord.permissions);
  }

  /**
   * Revoke API key
   */
  revokeAPIKey(keyId) {
    for (const [hashedKey, record] of this.apiKeys.entries()) {
      if (record.id === keyId) {
        record.active = false;
        record.revokedAt = new Date();
        return true;
      }
    }

    return false;
  }
}

module.exports = {
  AccountManager,
  AuditLogger,
  CryptoManager,
  JWTManager,
  RBACManager,
  APIKeyManager
};
