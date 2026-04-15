# FracAdapt Deployment Checklist
## NIST SP 800-171 Compliant Deployment

**Deployment Date:** [TO BE FILLED]  
**Environment:** [staging/production]  
**Deployed By:** [NAME]  
**Reviewed By:** [NAME]

---

## Pre-Deployment Phase (1-2 Days Before)

### Security Configuration
- [ ] Generate JWT_SECRET: `openssl rand -base64 32`
- [ ] Generate SIGNING_SECRET: `openssl rand -hex 32`
- [ ] Generate ENCRYPTION_KEY: `openssl rand -hex 32`
- [ ] Store secrets in secure vault (AWS Secrets Manager, Azure Key Vault, etc.)
- [ ] Verify .env is in .gitignore
- [ ] Create .env file with all required variables
- [ ] Verify no hardcoded secrets in code
- [ ] Review PRODUCTION_AUDIT_REPORT.md for critical issues

### Code Review
- [ ] Code review completed by security team
- [ ] All critical issues from audit report resolved
- [ ] All high-priority issues addressed
- [ ] Security headers verified in server.js
- [ ] CORS whitelist configured correctly
- [ ] Authentication middleware integrated
- [ ] Authorization checks in place
- [ ] Audit logging enabled

### Dependencies
- [ ] Run `npm install` to install dependencies
- [ ] Verify unused packages removed (aws-sdk, redis, node-fetch)
- [ ] Check for security vulnerabilities: `npm audit`
- [ ] Update package-lock.json
- [ ] Review package.json for correct versions

### Database
- [ ] Database schema reviewed
- [ ] Migration scripts tested
- [ ] Backup strategy documented
- [ ] Database initialization script tested
- [ ] Admin account creation script prepared

### Documentation
- [ ] SECURITY_IMPLEMENTATION.md reviewed
- [ ] SECURITY_SETUP_GUIDE.md reviewed
- [ ] NIST_COMPLIANCE_SUMMARY.md reviewed
- [ ] SECURITY_QUICK_REFERENCE.md reviewed
- [ ] Runbooks prepared for operations team
- [ ] Incident response procedures documented

---

## Staging Deployment (2-3 Days)

### Environment Setup
- [ ] Staging server provisioned
- [ ] TLS certificate installed (Let's Encrypt or CA-signed)
- [ ] Verify TLS 1.3 enabled
- [ ] CORS whitelist configured for staging domain
- [ ] Environment variables set in staging
- [ ] Database initialized in staging
- [ ] Admin account created in staging

### Application Deployment
- [ ] Clone repository to staging
- [ ] Install dependencies: `npm install`
- [ ] Initialize database: `node server/database/init.js`
- [ ] Create admin user: `node setup-admin.js`
- [ ] Start server: `npm start`
- [ ] Verify server is running: `curl http://localhost:5005/api/v1/health`

### Security Testing
- [ ] Test user registration: `POST /api/auth/register`
- [ ] Test user login: `POST /api/auth/login`
- [ ] Test JWT authentication: `GET /api/fleet/data` with token
- [ ] Test API key authentication: `GET /api/fleet/data` with API key
- [ ] Test authorization (permission denied): Try accessing admin endpoint as viewer
- [ ] Test account lockout: 5 failed login attempts
- [ ] Test password policy: Try weak password
- [ ] Test token expiration: Wait 1 hour and retry
- [ ] Test token refresh: `POST /api/auth/refresh`
- [ ] Test logout: `POST /api/auth/logout`
- [ ] Test API key rotation: `POST /api/auth/api-keys/:keyId/rotate`
- [ ] Test API key revocation: `DELETE /api/auth/api-keys/:keyId`

### Audit Logging Testing
- [ ] Verify audit logs are created: `GET /api/auth/audit-log`
- [ ] Check authentication events logged
- [ ] Check access control events logged
- [ ] Check API key events logged
- [ ] Verify audit log filtering works
- [ ] Verify severity levels are correct

### Security Headers Testing
- [ ] Check Strict-Transport-Security header: `curl -I https://staging.fracadapt.com/api/v1/health`
- [ ] Check X-Content-Type-Options header
- [ ] Check X-Frame-Options header
- [ ] Check X-XSS-Protection header
- [ ] Check Content-Security-Policy header
- [ ] Check Referrer-Policy header

### CORS Testing
- [ ] Test allowed origin: Request from staging frontend
- [ ] Test disallowed origin: Request from unauthorized domain
- [ ] Verify CORS headers in response

### Performance Testing
- [ ] Load test with 100 concurrent users
- [ ] Monitor response times (should be <100ms)
- [ ] Monitor CPU usage (should be <50%)
- [ ] Monitor memory usage (should be <500MB)
- [ ] Monitor database connections
- [ ] Verify no memory leaks

### Integration Testing
- [ ] Test fleet data endpoints
- [ ] Test mission endpoints
- [ ] Test vehicle endpoints
- [ ] Test maintenance endpoints
- [ ] Verify all endpoints require authentication
- [ ] Verify all endpoints check permissions

### Monitoring Setup
- [ ] CloudWatch logs configured (if using AWS)
- [ ] Log aggregation configured
- [ ] Alerts configured for failed authentication
- [ ] Alerts configured for access denials
- [ ] Alerts configured for errors
- [ ] Dashboard created for monitoring

### Backup & Recovery
- [ ] Database backup tested
- [ ] Backup restoration tested
- [ ] Recovery time objective (RTO) documented
- [ ] Recovery point objective (RPO) documented
- [ ] Backup schedule configured

### Sign-Off
- [ ] Security team sign-off: _________________ Date: _______
- [ ] Operations team sign-off: _________________ Date: _______
- [ ] QA team sign-off: _________________ Date: _______

---

## Production Deployment (1 Day)

### Pre-Deployment Verification
- [ ] All staging tests passed
- [ ] All sign-offs obtained
- [ ] Rollback plan prepared
- [ ] Incident response team on standby
- [ ] Maintenance window scheduled
- [ ] Stakeholders notified

### Production Environment Setup
- [ ] Production server provisioned
- [ ] TLS certificate installed (CA-signed, not self-signed)
- [ ] Verify TLS 1.3 enabled
- [ ] CORS whitelist configured for production domain
- [ ] Environment variables set in production
- [ ] Secrets stored in secure vault
- [ ] Database initialized in production
- [ ] Admin account created in production

### Application Deployment
- [ ] Clone repository to production
- [ ] Install dependencies: `npm install`
- [ ] Initialize database: `node server/database/init.js`
- [ ] Create admin user: `node setup-admin.js`
- [ ] Start server: `NODE_ENV=production npm start`
- [ ] Verify server is running: `curl https://api.fracadapt.com/api/v1/health`

### Post-Deployment Verification
- [ ] Health check endpoint responds: `GET /api/v1/health`
- [ ] Status endpoint responds: `GET /api/v1/status`
- [ ] Authentication works: `POST /api/auth/login`
- [ ] Fleet data accessible: `GET /api/fleet/data`
- [ ] Audit logs created: `GET /api/auth/audit-log`
- [ ] Security headers present: `curl -I https://api.fracadapt.com/api/v1/health`
- [ ] TLS 1.3 verified: `openssl s_client -connect api.fracadapt.com:443 -tls1_3`
- [ ] No errors in logs
- [ ] Database connectivity verified
- [ ] All endpoints responding

### Smoke Testing
- [ ] Register new user
- [ ] Login with new user
- [ ] Generate API key
- [ ] Access fleet data with JWT
- [ ] Access fleet data with API key
- [ ] Test permission denial
- [ ] View audit logs
- [ ] Logout

### Monitoring Verification
- [ ] Logs appearing in log aggregation
- [ ] Metrics being collected
- [ ] Alerts configured and working
- [ ] Dashboard displaying data
- [ ] No critical alerts firing

### Documentation Update
- [ ] Update deployment log
- [ ] Document any issues encountered
- [ ] Update runbooks if needed
- [ ] Notify team of deployment completion
- [ ] Update status page

### Sign-Off
- [ ] Deployment completed by: _________________ Date: _______
- [ ] Verified by: _________________ Date: _______
- [ ] Approved by: _________________ Date: _______

---

## Post-Deployment Phase (1 Week)

### Monitoring & Validation
- [ ] Monitor error rates (should be <0.1%)
- [ ] Monitor response times (should be <100ms)
- [ ] Monitor authentication success rate (should be >99%)
- [ ] Monitor API key usage
- [ ] Review audit logs for anomalies
- [ ] Check for failed authentication attempts
- [ ] Verify no security alerts

### User Acceptance Testing
- [ ] End users can login
- [ ] End users can access fleet data
- [ ] End users can create missions
- [ ] End users can view audit logs (if authorized)
- [ ] No reported issues from users

### Security Validation
- [ ] Penetration testing completed
- [ ] Vulnerability scan completed
- [ ] Security audit completed
- [ ] All findings documented
- [ ] Remediation plan created for any issues

### Performance Validation
- [ ] Response times acceptable
- [ ] CPU usage acceptable
- [ ] Memory usage acceptable
- [ ] Database performance acceptable
- [ ] No bottlenecks identified

### Backup Validation
- [ ] Backup completed successfully
- [ ] Backup restoration tested
- [ ] Backup retention policy verified
- [ ] Backup monitoring configured

### Documentation
- [ ] Deployment report completed
- [ ] Lessons learned documented
- [ ] Runbooks updated
- [ ] Troubleshooting guide updated
- [ ] Team trained on new security features

### Sign-Off
- [ ] Post-deployment validation completed by: _________________ Date: _______
- [ ] Approved for production by: _________________ Date: _______

---

## Rollback Plan (If Needed)

### Rollback Triggers
- [ ] Critical security vulnerability discovered
- [ ] Authentication system not working
- [ ] Data corruption detected
- [ ] Performance degradation >50%
- [ ] More than 5% error rate

### Rollback Procedure
1. [ ] Notify all stakeholders
2. [ ] Stop production server
3. [ ] Restore database from backup
4. [ ] Revert to previous application version
5. [ ] Restart server
6. [ ] Verify system is operational
7. [ ] Run smoke tests
8. [ ] Document rollback reason
9. [ ] Schedule post-mortem

### Rollback Sign-Off
- [ ] Rollback decision made by: _________________ Date: _______
- [ ] Rollback completed by: _________________ Date: _______
- [ ] System verified by: _________________ Date: _______

---

## Security Compliance Verification

### NIST SP 800-171 Controls
- [ ] AC-2: Account Management - Verified
- [ ] AC-3: Access Control Enforcement - Verified
- [ ] AU-2: Audit Events - Verified
- [ ] AU-3: Content of Audit Records - Verified
- [ ] SC-8: Transmission Confidentiality & Integrity - Verified
- [ ] SC-13: Cryptographic Protection - Verified
- [ ] IA-2: Authentication - Verified
- [ ] IA-5: Authentication Mechanisms - Verified

### DFARS 252.204-7012 Requirements
- [ ] CUI Protection - Verified
- [ ] Access Control - Verified
- [ ] Audit & Accountability - Verified
- [ ] Identification & Authentication - Verified
- [ ] System & Communications Protection - Verified
- [ ] Incident Response - Verified

### Compliance Sign-Off
- [ ] Security compliance verified by: _________________ Date: _______
- [ ] Compliance approved by: _________________ Date: _______

---

## Operational Handoff

### Documentation Provided
- [ ] SECURITY_IMPLEMENTATION.md
- [ ] SECURITY_SETUP_GUIDE.md
- [ ] SECURITY_QUICK_REFERENCE.md
- [ ] NIST_COMPLIANCE_SUMMARY.md
- [ ] Runbooks for common tasks
- [ ] Incident response procedures
- [ ] Troubleshooting guide
- [ ] API documentation

### Team Training
- [ ] Operations team trained on security features
- [ ] Support team trained on troubleshooting
- [ ] Security team trained on audit logging
- [ ] Management briefed on compliance status

### Ongoing Maintenance
- [ ] API key rotation schedule: Every 90 days
- [ ] Password rotation schedule: Every 90 days
- [ ] JWT secret rotation schedule: Annually
- [ ] Security audit schedule: Quarterly
- [ ] Penetration testing schedule: Annually
- [ ] Dependency updates: Monthly
- [ ] Security patches: As needed

### Handoff Sign-Off
- [ ] Operations team ready: _________________ Date: _______
- [ ] Support team ready: _________________ Date: _______
- [ ] Security team ready: _________________ Date: _______
- [ ] Handoff completed by: _________________ Date: _______

---

## Deployment Summary

**Deployment Date:** _______________________  
**Environment:** _______________________  
**Version:** _______________________  
**Status:** ☐ Successful ☐ Rollback ☐ Partial

**Issues Encountered:**
```
[List any issues encountered during deployment]
```

**Resolutions:**
```
[List how issues were resolved]
```

**Lessons Learned:**
```
[Document lessons learned for future deployments]
```

**Next Steps:**
```
[Document any follow-up actions needed]
```

---

## Approval Signatures

| Role | Name | Signature | Date |
|------|------|-----------|------|
| Deployment Lead | _________________ | _________________ | _______ |
| Security Lead | _________________ | _________________ | _______ |
| Operations Lead | _________________ | _________________ | _______ |
| Project Manager | _________________ | _________________ | _______ |

---

## Contact Information

**In Case of Emergency:**
- Security Team: [PHONE/EMAIL]
- Operations Team: [PHONE/EMAIL]
- On-Call Engineer: [PHONE/EMAIL]
- Incident Commander: [PHONE/EMAIL]

**Escalation Path:**
1. On-Call Engineer
2. Operations Lead
3. Security Lead
4. Project Manager
5. Executive Sponsor

---

**Checklist Version:** 1.0  
**Last Updated:** November 24, 2025  
**Next Review:** [DATE]
