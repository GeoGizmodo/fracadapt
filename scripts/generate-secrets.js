#!/usr/bin/env node

/**
 * Generate Secure Secrets for FracAdapt
 * Run: node scripts/generate-secrets.js
 */

const crypto = require('crypto');

console.log('\n🔐 FracAdapt Security Secrets Generator\n');
console.log('=' .repeat(60));

// Generate API Key
const apiKey = 'frac_' + crypto.randomBytes(32).toString('hex');
console.log('\n1. API_KEY_1 (for Railway & Amplify):');
console.log('   ' + apiKey);

// Generate JWT Secret
const jwtSecret = crypto.randomBytes(32).toString('base64');
console.log('\n2. JWT_SECRET (for Railway):');
console.log('   ' + jwtSecret);

// Generate Signing Secret
const signingSecret = crypto.randomBytes(32).toString('hex');
console.log('\n3. SIGNING_SECRET (for Railway):');
console.log('   ' + signingSecret);

// Generate Encryption Key
const encryptionKey = crypto.randomBytes(32).toString('hex');
console.log('\n4. ENCRYPTION_KEY (for Railway):');
console.log('   ' + encryptionKey);

console.log('\n' + '='.repeat(60));
console.log('\n📋 Railway Environment Variables:\n');
console.log(`API_KEY_1=${apiKey}`);
console.log(`JWT_SECRET=${jwtSecret}`);
console.log(`SIGNING_SECRET=${signingSecret}`);
console.log(`ENCRYPTION_KEY=${encryptionKey}`);
console.log(`NODE_ENV=production`);

console.log('\n📋 Amplify Environment Variables:\n');
console.log(`REACT_APP_API_KEY=${apiKey}`);

console.log('\n' + '='.repeat(60));
console.log('\n⚠️  IMPORTANT:');
console.log('   1. Copy these values to Railway and Amplify');
console.log('   2. Never commit these to git');
console.log('   3. Store securely (password manager)');
console.log('   4. Rotate every 90 days\n');
