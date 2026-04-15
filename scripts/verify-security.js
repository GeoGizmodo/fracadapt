#!/usr/bin/env node

/**
 * Verify Security Configuration
 * Run: node scripts/verify-security.js
 */

const fs = require('fs');
const path = require('path');

console.log('\n🔍 FracAdapt Security Verification\n');
console.log('=' .repeat(60));

let issues = [];
let warnings = [];
let passed = [];

// Check 1: API key not hardcoded in axiosConfig
console.log('\n1. Checking frontend API key configuration...');
const axiosConfigPath = path.join(__dirname, '../client/src/utils/axiosConfig.js');
if (fs.existsSync(axiosConfigPath)) {
  const content = fs.readFileSync(axiosConfigPath, 'utf8');
  
  if (content.includes("API_KEY = 'demo_key_fracadapt_phase1_2024'")) {
    issues.push('❌ CRITICAL: Hardcoded API key found in axiosConfig.js');
  } else if (content.includes('process.env.REACT_APP_API_KEY')) {
    passed.push('✅ API key uses environment variable');
  } else {
    warnings.push('⚠️  API key configuration unclear');
  }
} else {
  warnings.push('⚠️  axiosConfig.js not found');
}

// Check 2: .env files not committed
console.log('2. Checking .env file security...');
const gitignorePath = path.join(__dirname, '../.gitignore');
if (fs.existsSync(gitignorePath)) {
  const gitignore = fs.readFileSync(gitignorePath, 'utf8');
  if (gitignore.includes('.env')) {
    passed.push('✅ .env files in .gitignore');
  } else {
    issues.push('❌ .env files not in .gitignore');
  }
}

// Check 3: Production env file exists
console.log('3. Checking production environment file...');
const prodEnvPath = path.join(__dirname, '../client/.env.production');
if (fs.existsSync(prodEnvPath)) {
  const prodEnv = fs.readFileSync(prodEnvPath, 'utf8');
  if (prodEnv.includes('REACT_APP_API_KEY')) {
    passed.push('✅ Production env configured for API key');
  } else {
    warnings.push('⚠️  REACT_APP_API_KEY not in .env.production');
  }
}

// Check 4: CORS configuration
console.log('4. Checking CORS configuration...');
const serverPath = path.join(__dirname, '../server.js');
if (fs.existsSync(serverPath)) {
  const serverContent = fs.readFileSync(serverPath, 'utf8');
  
  if (serverContent.includes("callback(null, true);  // Allow anyway")) {
    warnings.push('⚠️  CORS policy too permissive in production');
  } else {
    passed.push('✅ CORS policy properly configured');
  }
}

// Check 5: Backend environment variables
console.log('5. Checking backend environment configuration...');
const backendEnvExample = path.join(__dirname, '../.env.example');
if (fs.existsSync(backendEnvExample)) {
  const envExample = fs.readFileSync(backendEnvExample, 'utf8');
  const requiredVars = ['JWT_SECRET', 'SIGNING_SECRET', 'ENCRYPTION_KEY', 'API_KEY'];
  
  requiredVars.forEach(varName => {
    if (envExample.includes(varName)) {
      passed.push(`✅ ${varName} documented in .env.example`);
    }
  });
}

// Check 6: Authentication routes exist
console.log('6. Checking authentication system...');
const authRoutesPath = path.join(__dirname, '../server/routes/auth.js');
if (fs.existsSync(authRoutesPath)) {
  passed.push('✅ Authentication routes exist');
} else {
  warnings.push('⚠️  Authentication routes not found');
}

// Print results
console.log('\n' + '='.repeat(60));
console.log('\n📊 RESULTS:\n');

if (passed.length > 0) {
  console.log('✅ PASSED (' + passed.length + '):');
  passed.forEach(p => console.log('   ' + p));
}

if (warnings.length > 0) {
  console.log('\n⚠️  WARNINGS (' + warnings.length + '):');
  warnings.forEach(w => console.log('   ' + w));
}

if (issues.length > 0) {
  console.log('\n❌ CRITICAL ISSUES (' + issues.length + '):');
  issues.forEach(i => console.log('   ' + i));
}

console.log('\n' + '='.repeat(60));

if (issues.length > 0) {
  console.log('\n🚨 SECURITY ISSUES FOUND - DO NOT DEPLOY');
  console.log('   Fix critical issues before allowing user logins\n');
  process.exit(1);
} else if (warnings.length > 0) {
  console.log('\n⚠️  WARNINGS FOUND - Review before deployment');
  console.log('   Address warnings to improve security\n');
  process.exit(0);
} else {
  console.log('\n✅ ALL SECURITY CHECKS PASSED');
  console.log('   Ready for deployment\n');
  process.exit(0);
}
