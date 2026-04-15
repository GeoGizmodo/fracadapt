/**
 * Centralized Logging Utility
 * Provides structured logging with timestamps and context
 */

class Logger {
    constructor(service = 'Server') {
        this.service = service;
        this.isProduction = process.env.NODE_ENV === 'production';
        this.logBuffer = [];
        this.maxBufferSize = 1000;
        
        // Debug: Log initialization
        if (!this.isProduction) {
            console.log(`[Logger] Initialized for service: ${service}, NODE_ENV: ${process.env.NODE_ENV}`);
        }
    }

    /**
     * Format timestamp for logs
     */
    getTimestamp() {
        return new Date().toISOString();
    }
    
    /**
     * Buffer log for debugging (keeps last N logs in memory)
     */
    bufferLog(level, message, data) {
        const logEntry = {
            timestamp: this.getTimestamp(),
            service: this.service,
            level,
            message,
            data,
            env: process.env.NODE_ENV
        };
        
        this.logBuffer.push(logEntry);
        if (this.logBuffer.length > this.maxBufferSize) {
            this.logBuffer.shift();
        }
    }
    
    /**
     * Get buffered logs for debugging
     */
    getBufferedLogs(count = 50) {
        return this.logBuffer.slice(-count);
    }
    
    /**
     * Export logs to file or external service
     */
    exportLogs() {
        return {
            service: this.service,
            environment: process.env.NODE_ENV,
            timestamp: this.getTimestamp(),
            logs: this.logBuffer,
            totalLogs: this.logBuffer.length
        };
    }

    /**
     * Format log message with context
     */
    formatMessage(level, message, data = null) {
        const timestamp = this.getTimestamp();
        const context = `[${timestamp}] [${this.service}] [${level}]`;
        
        if (data) {
            return `${context} ${message}\n   Data: ${JSON.stringify(data, null, 2)}`;
        }
        return `${context} ${message}`;
    }

    // Log levels with emoji prefixes
    debug(message, data = null) {
        const formatted = this.formatMessage('DEBUG', `📝 ${message}`, data);
        this.bufferLog('DEBUG', message, data);
        console.log(formatted);
        // Force flush in production
        if (this.isProduction) {
            process.stdout.write('');
        }
    }

    info(message, data = null) {
        const formatted = this.formatMessage('INFO', `ℹ️  ${message}`, data);
        this.bufferLog('INFO', message, data);
        console.log(formatted);
        if (this.isProduction) {
            process.stdout.write('');
        }
    }

    success(message, data = null) {
        const formatted = this.formatMessage('SUCCESS', `✅ ${message}`, data);
        this.bufferLog('SUCCESS', message, data);
        console.log(formatted);
        if (this.isProduction) {
            process.stdout.write('');
        }
    }

    warn(message, data = null) {
        const formatted = this.formatMessage('WARN', `⚠️  ${message}`, data);
        this.bufferLog('WARN', message, data);
        console.warn(formatted);
        if (this.isProduction) {
            process.stderr.write('');
        }
    }

    error(message, data = null) {
        const formatted = this.formatMessage('ERROR', `❌ ${message}`, data);
        this.bufferLog('ERROR', message, data);
        console.error(formatted);
        if (this.isProduction) {
            process.stderr.write('');
        }
    }

    /**
     * Log API requests
     */
    logApiRequest(method, endpoint, statusCode, duration) {
        const status = statusCode >= 200 && statusCode < 300 ? '✅' : '❌';
        const message = `${status} ${method} ${endpoint} - ${statusCode} (${duration}ms)`;
        console.log(`[${this.getTimestamp()}] [API] ${message}`);
    }

    /**
     * Log database operations
     */
    logDbOperation(operation, table, duration, success = true) {
        const status = success ? '✅' : '❌';
        const message = `${status} DB ${operation} on ${table} (${duration}ms)`;
        console.log(`[${this.getTimestamp()}] [DATABASE] ${message}`);
    }

    /**
     * Log external API calls
     */
    logExternalApi(service, endpoint, statusCode, duration) {
        const status = statusCode >= 200 && statusCode < 300 ? '✅' : '❌';
        const message = `${status} ${service} ${endpoint} - ${statusCode} (${duration}ms)`;
        console.log(`[${this.getTimestamp()}] [EXTERNAL_API] ${message}`);
    }

    /**
     * Log cache operations
     */
    logCache(operation, key, hit = null, duration = null) {
        let message = `${operation} cache key: ${key}`;
        if (hit !== null) {
            message += ` - ${hit ? '✅ HIT' : '❌ MISS'}`;
        }
        if (duration !== null) {
            message += ` (${duration}ms)`;
        }
        console.log(`[${this.getTimestamp()}] [CACHE] ${message}`);
    }

    /**
     * Log validation errors
     */
    logValidation(field, value, reason) {
        const message = `❌ Validation failed for ${field}: ${reason}`;
        console.error(`[${this.getTimestamp()}] [VALIDATION] ${message}\n   Received: ${JSON.stringify(value)}`);
    }

    /**
     * Log quota tracking
     */
    logQuota(service, usage, limit, percentage) {
        const status = percentage > 80 ? '⚠️ ' : '✅';
        const message = `${status}${service} quota: ${usage}/${limit} (${percentage.toFixed(1)}%)`;
        console.log(`[${this.getTimestamp()}] [QUOTA] ${message}`);
    }
}

module.exports = Logger;
