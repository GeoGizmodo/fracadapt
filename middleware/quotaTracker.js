/**
 * External API Quota Tracker
 * Tracks usage of OpenRouteService and OpenTopography APIs
 * Provides warnings and prevents quota exhaustion
 * Persists data to SQLite database
 */

const { QuotaUsage, QuotaAlert } = require('../server/database/models');
const { Op } = require('sequelize');

class QuotaTracker {
    constructor() {
        this.initialized = false;
        // OpenRouteService quotas (monthly limits)
        this.orsQuotas = {
            directionsV2: { limit: 2000, used: 0, perMinute: 40 },
            exportV2: { limit: 100, used: 0, perMinute: 5 },
            isochronesV2: { limit: 500, used: 0, perMinute: 20 },
            matrixV2: { limit: 500, used: 0, perMinute: 40 },
            snapV2: { limit: 2000, used: 0, perMinute: 100 },
            elevationLine: { limit: 200, used: 0, perMinute: 40 },
            elevationPoint: { limit: 2000, used: 0, perMinute: 100 },
            geocodeAutocomplete: { limit: 1000, used: 0, perMinute: 100 },
            geocodeReverse: { limit: 1000, used: 0, perMinute: 100 },
            geocodeSearch: { limit: 1000, used: 0, perMinute: 100 },
            optimization: { limit: 500, used: 0, perMinute: 40 },
            pois: { limit: 500, used: 0, perMinute: 60 }
        };

        // OpenTopography tracking (daily limits enforced)
        this.openTopoStats = {
            calls: 0,
            dataDownloaded: 0, // bytes
            cacheHits: 0,
            cacheMisses: 0,
            dailyLimit: 500, // 500 for academics, 100 for non-academics
            areaLimit: 450000, // 450,000 km² for 30m datasets
            totalAreaRequested: 0 // km²
        };

        // Rate tracking (per minute)
        this.rateTracking = {
            ors: {},
            openTopo: { calls: [], dataTransfer: [] }
        };

        // Alert thresholds
        this.alertThresholds = {
            warning: 0.75,  // 75% of quota
            critical: 0.90, // 90% of quota
            danger: 0.95    // 95% of quota
        };

        // Reset monthly quotas on the 1st of each month
        this.lastReset = new Date();
        this.checkMonthlyReset();

        // Alert history (prevent spam)
        this.alertHistory = new Map();

        // Don't initialize from database in constructor - will be called after DB is ready
        // this.initializeFromDatabase();
    }

    /**
     * Initialize quota data from database
     */
    async initializeFromDatabase() {
        try {
            const today = new Date().toISOString().split('T')[0];

            // Load ORS quotas from database
            const orsEndpoints = Object.keys(this.orsQuotas);
            for (const endpoint of orsEndpoints) {
                const usage = await QuotaUsage.findOne({
                    where: {
                        service: 'ors',
                        endpoint: endpoint,
                        date: today
                    }
                });

                if (usage) {
                    this.orsQuotas[endpoint].used = usage.calls;
                }
            }

            // Load OpenTopo stats from database
            const openTopoUsage = await QuotaUsage.findOne({
                where: {
                    service: 'opentopo',
                    date: today
                }
            });

            if (openTopoUsage) {
                this.openTopoStats.calls = openTopoUsage.calls;
                this.openTopoStats.dataDownloaded = parseInt(openTopoUsage.dataDownloaded);
                this.openTopoStats.totalAreaRequested = openTopoUsage.areaRequested;
                this.openTopoStats.cacheHits = openTopoUsage.cacheHits;
                this.openTopoStats.cacheMisses = openTopoUsage.cacheMisses;
            }

            this.initialized = true;
            console.log('📊 Quota Tracker initialized from database');
            console.log(`   ORS Directions: ${this.orsQuotas.directionsV2.used}/${this.orsQuotas.directionsV2.limit}`);
            console.log(`   OpenTopo: ${this.openTopoStats.calls}/${this.openTopoStats.dailyLimit} calls, ${this.openTopoStats.totalAreaRequested.toFixed(0)}/${this.openTopoStats.areaLimit} km²`);
        } catch (error) {
            console.error('❌ Failed to initialize quota tracker from database:', error);
            this.initialized = true; // Continue with in-memory tracking
        }
    }

    /**
     * Check if monthly reset is needed
     */
    checkMonthlyReset() {
        const now = new Date();
        const currentMonth = now.getMonth();
        const lastResetMonth = this.lastReset.getMonth();

        if (currentMonth !== lastResetMonth) {
            this.resetMonthlyQuotas();
        }
    }

    /**
     * Reset monthly quotas
     */
    resetMonthlyQuotas() {
        console.log('🔄 Resetting monthly API quotas...');
        
        Object.keys(this.orsQuotas).forEach(key => {
            this.orsQuotas[key].used = 0;
        });

        this.openTopoStats = {
            calls: 0,
            dataDownloaded: 0,
            cacheHits: 0,
            cacheMisses: 0,
            dailyLimit: 500,
            areaLimit: 450000,
            totalAreaRequested: 0
        };

        this.lastReset = new Date();
        this.alertHistory.clear();

        console.log('✅ Monthly quotas reset');
    }

    /**
     * Reset daily OpenTopography quota (called at midnight)
     */
    resetDailyOpenTopoQuota() {
        console.log('🔄 Resetting daily OpenTopography quota...');
        this.openTopoStats.calls = 0;
        this.openTopoStats.totalAreaRequested = 0;
        console.log('✅ Daily OpenTopography quota reset');
    }

    /**
     * Check if daily reset is needed for OpenTopography
     */
    checkDailyReset() {
        const now = new Date();
        const lastResetDate = this.lastReset.toDateString();
        const currentDate = now.toDateString();

        if (lastResetDate !== currentDate) {
            this.resetDailyOpenTopoQuota();
        }
    }

    /**
     * Track OpenRouteService API call
     */
    async trackORS(endpoint, success = true) {
        this.checkMonthlyReset();

        const endpointKey = this.normalizeEndpointKey(endpoint);
        
        if (!this.orsQuotas[endpointKey]) {
            console.warn(`⚠️  Unknown ORS endpoint: ${endpoint}`);
            return;
        }

        if (success) {
            this.orsQuotas[endpointKey].used++;

            // Save to database
            await this.saveORSUsageToDatabase(endpointKey);
        }

        // Track rate (per minute)
        if (!this.rateTracking.ors[endpointKey]) {
            this.rateTracking.ors[endpointKey] = [];
        }
        this.rateTracking.ors[endpointKey].push(Date.now());
        this.cleanOldRateData(this.rateTracking.ors[endpointKey]);

        // Check for alerts
        this.checkQuotaAlerts(endpointKey);

        // Log usage
        const quota = this.orsQuotas[endpointKey];
        const percentage = (quota.used / quota.limit * 100).toFixed(1);
        console.log(`📊 ORS ${endpointKey}: ${quota.used}/${quota.limit} (${percentage}%)`);
    }

    /**
     * Save ORS usage to database
     */
    async saveORSUsageToDatabase(endpoint) {
        try {
            const today = new Date().toISOString().split('T')[0];
            const quota = this.orsQuotas[endpoint];

            await QuotaUsage.upsert({
                service: 'ors',
                endpoint: endpoint,
                date: today,
                calls: quota.used,
                dataDownloaded: 0,
                areaRequested: 0,
                cacheHits: 0,
                cacheMisses: 0
            });
        } catch (error) {
            console.error('❌ Failed to save ORS usage to database:', error);
        }
    }

    /**
     * Track OpenTopography API call
     */
    async trackOpenTopo(dataSize, fromCache = false, areaKm2 = 0) {
        this.checkMonthlyReset();
        this.checkDailyReset();

        if (fromCache) {
            this.openTopoStats.cacheHits++;
            console.log(`✅ OpenTopo Cache HIT (${this.openTopoStats.cacheHits} hits, ${this.openTopoStats.cacheMisses} misses)`);
        } else {
            this.openTopoStats.calls++;
            this.openTopoStats.cacheMisses++;
            this.openTopoStats.dataDownloaded += dataSize;
            this.openTopoStats.totalAreaRequested += areaKm2;

            // Track rate
            this.rateTracking.openTopo.calls.push(Date.now());
            this.rateTracking.openTopo.dataTransfer.push({ time: Date.now(), size: dataSize });
            this.cleanOldRateData(this.rateTracking.openTopo.calls);
            this.cleanOldRateData(this.rateTracking.openTopo.dataTransfer);

            const dataMB = (dataSize / 1024 / 1024).toFixed(2);
            const totalMB = (this.openTopoStats.dataDownloaded / 1024 / 1024).toFixed(2);
            const areaFormatted = areaKm2.toFixed(2);
            console.log(`📊 OpenTopo: ${this.openTopoStats.calls}/${this.openTopoStats.dailyLimit} calls, ${totalMB} MB total (${dataMB} MB, ${areaFormatted} km² this call)`);

            // Check quota alerts
            this.checkOpenTopoQuotaAlerts();
        }

        // Save to database (both cache hits and misses)
        await this.saveOpenTopoUsageToDatabase();

        // Calculate cache hit rate
        const totalRequests = this.openTopoStats.cacheHits + this.openTopoStats.cacheMisses;
        const hitRate = totalRequests > 0 ? (this.openTopoStats.cacheHits / totalRequests * 100).toFixed(1) : 0;
        
        if (totalRequests % 10 === 0 && totalRequests > 0) {
            console.log(`📈 OpenTopo Cache Hit Rate: ${hitRate}% (${this.openTopoStats.cacheHits}/${totalRequests})`);
        }
    }

    /**
     * Save OpenTopo usage to database
     */
    async saveOpenTopoUsageToDatabase() {
        try {
            const today = new Date().toISOString().split('T')[0];

            await QuotaUsage.upsert({
                service: 'opentopo',
                endpoint: null,
                date: today,
                calls: this.openTopoStats.calls,
                dataDownloaded: this.openTopoStats.dataDownloaded,
                areaRequested: this.openTopoStats.totalAreaRequested,
                cacheHits: this.openTopoStats.cacheHits,
                cacheMisses: this.openTopoStats.cacheMisses
            });
        } catch (error) {
            console.error('❌ Failed to save OpenTopo usage to database:', error);
        }
    }

    /**
     * Check OpenTopography quota alerts
     */
    async checkOpenTopoQuotaAlerts() {
        const callsPercentage = (this.openTopoStats.calls / this.openTopoStats.dailyLimit) * 100;
        const areaPercentage = (this.openTopoStats.totalAreaRequested / this.openTopoStats.areaLimit) * 100;

        // Alert for daily call limit
        if (callsPercentage >= 95) {
            const message = `OpenTopography at ${callsPercentage.toFixed(1)}% of daily limit (${this.openTopoStats.calls}/${this.openTopoStats.dailyLimit})`;
            console.error(`🚨 DANGER: ${message}`);
            await this.saveAlert('opentopo', null, 'DANGER', callsPercentage, message);
        } else if (callsPercentage >= 90) {
            const message = `OpenTopography at ${callsPercentage.toFixed(1)}% of daily limit (${this.openTopoStats.calls}/${this.openTopoStats.dailyLimit})`;
            console.error(`⚠️  CRITICAL: ${message}`);
            await this.saveAlert('opentopo', null, 'CRITICAL', callsPercentage, message);
        } else if (callsPercentage >= 75) {
            const message = `OpenTopography at ${callsPercentage.toFixed(1)}% of daily limit (${this.openTopoStats.calls}/${this.openTopoStats.dailyLimit})`;
            console.warn(`⚠️  WARNING: ${message}`);
            await this.saveAlert('opentopo', null, 'WARNING', callsPercentage, message);
        }

        // Alert for area limit
        if (areaPercentage >= 95) {
            const message = `OpenTopography area at ${areaPercentage.toFixed(1)}% of limit (${this.openTopoStats.totalAreaRequested.toFixed(0)}/${this.openTopoStats.areaLimit} km²)`;
            console.error(`🚨 DANGER: ${message}`);
            await this.saveAlert('opentopo', 'area', 'DANGER', areaPercentage, message);
        } else if (areaPercentage >= 90) {
            const message = `OpenTopography area at ${areaPercentage.toFixed(1)}% of limit (${this.openTopoStats.totalAreaRequested.toFixed(0)}/${this.openTopoStats.areaLimit} km²)`;
            console.error(`⚠️  CRITICAL: ${message}`);
            await this.saveAlert('opentopo', 'area', 'CRITICAL', areaPercentage, message);
        } else if (areaPercentage >= 75) {
            const message = `OpenTopography area at ${areaPercentage.toFixed(1)}% of limit (${this.openTopoStats.totalAreaRequested.toFixed(0)}/${this.openTopoStats.areaLimit} km²)`;
            console.warn(`⚠️  WARNING: ${message}`);
            await this.saveAlert('opentopo', 'area', 'WARNING', areaPercentage, message);
        }
    }

    /**
     * Save alert to database
     */
    async saveAlert(service, endpoint, alertLevel, percentage, message) {
        try {
            // Check if we already alerted for this level today
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const existingAlert = await QuotaAlert.findOne({
                where: {
                    service: service,
                    endpoint: endpoint,
                    alertLevel: alertLevel,
                    alertDate: {
                        [Op.gte]: today
                    }
                }
            });

            if (!existingAlert) {
                await QuotaAlert.create({
                    service: service,
                    endpoint: endpoint,
                    alertLevel: alertLevel,
                    percentage: percentage,
                    message: message,
                    alertDate: new Date()
                });
            }
        } catch (error) {
            console.error('❌ Failed to save alert to database:', error);
        }
    }

    /**
     * Check if request would exceed quota
     */
    canMakeRequest(service, endpoint = 'directionsV2', areaKm2 = 0) {
        this.checkMonthlyReset();
        this.checkDailyReset();

        if (service === 'ors') {
            const endpointKey = this.normalizeEndpointKey(endpoint);
            const quota = this.orsQuotas[endpointKey];
            
            if (!quota) return true; // Unknown endpoint, allow

            const remaining = quota.limit - quota.used;
            const percentage = (quota.used / quota.limit * 100);

            if (remaining <= 0) {
                console.error(`❌ ORS ${endpointKey} quota exhausted: ${quota.used}/${quota.limit}`);
                return false;
            }

            if (percentage >= 95) {
                console.warn(`⚠️  ORS ${endpointKey} quota critical: ${quota.used}/${quota.limit} (${percentage.toFixed(1)}%)`);
            }

            return true;
        }

        if (service === 'opentopo') {
            // Check daily call limit
            if (this.openTopoStats.calls >= this.openTopoStats.dailyLimit) {
                console.error(`❌ OpenTopography daily quota exhausted: ${this.openTopoStats.calls}/${this.openTopoStats.dailyLimit} calls`);
                return false;
            }

            // Check area limit
            const projectedArea = this.openTopoStats.totalAreaRequested + areaKm2;
            if (projectedArea > this.openTopoStats.areaLimit) {
                console.error(`❌ OpenTopography area limit would be exceeded: ${projectedArea.toFixed(0)}/${this.openTopoStats.areaLimit} km²`);
                return false;
            }

            // Warn if getting close
            const callsPercentage = (this.openTopoStats.calls / this.openTopoStats.dailyLimit) * 100;
            if (callsPercentage >= 90) {
                console.warn(`⚠️  OpenTopography quota critical: ${this.openTopoStats.calls}/${this.openTopoStats.dailyLimit} calls (${callsPercentage.toFixed(1)}%)`);
            }

            return true;
        }

        return true;
    }

    /**
     * Get current quota status
     */
    getQuotaStatus() {
        this.checkMonthlyReset();

        const orsStatus = {};
        Object.keys(this.orsQuotas).forEach(key => {
            const quota = this.orsQuotas[key];
            const percentage = (quota.used / quota.limit * 100);
            const remaining = quota.limit - quota.used;

            orsStatus[key] = {
                used: quota.used,
                limit: quota.limit,
                remaining: remaining,
                percentage: parseFloat(percentage.toFixed(1)),
                status: this.getQuotaStatusLevel(percentage)
            };
        });

        const cacheHitRate = this.openTopoStats.cacheHits + this.openTopoStats.cacheMisses > 0
            ? (this.openTopoStats.cacheHits / (this.openTopoStats.cacheHits + this.openTopoStats.cacheMisses) * 100).toFixed(1)
            : 0;

        const openTopoCallsPercentage = (this.openTopoStats.calls / this.openTopoStats.dailyLimit * 100).toFixed(1);
        const openTopoAreaPercentage = (this.openTopoStats.totalAreaRequested / this.openTopoStats.areaLimit * 100).toFixed(1);

        return {
            openRouteService: orsStatus,
            openTopography: {
                calls: this.openTopoStats.calls,
                dailyLimit: this.openTopoStats.dailyLimit,
                callsRemaining: this.openTopoStats.dailyLimit - this.openTopoStats.calls,
                callsPercentage: parseFloat(openTopoCallsPercentage),
                totalAreaRequested: parseFloat(this.openTopoStats.totalAreaRequested.toFixed(2)),
                areaLimit: this.openTopoStats.areaLimit,
                areaRemaining: parseFloat((this.openTopoStats.areaLimit - this.openTopoStats.totalAreaRequested).toFixed(2)),
                areaPercentage: parseFloat(openTopoAreaPercentage),
                dataDownloadedMB: (this.openTopoStats.dataDownloaded / 1024 / 1024).toFixed(2),
                cacheHits: this.openTopoStats.cacheHits,
                cacheMisses: this.openTopoStats.cacheMisses,
                cacheHitRate: parseFloat(cacheHitRate),
                status: this.getOpenTopoStatus(),
                hasQuotaLimits: true
            },
            lastReset: this.lastReset.toISOString(),
            nextReset: this.getNextResetDate().toISOString(),
            nextDailyReset: this.getNextDailyResetDate().toISOString()
        };
    }

    /**
     * Get OpenTopography quota status
     */
    getOpenTopoStatus() {
        const callsPercentage = (this.openTopoStats.calls / this.openTopoStats.dailyLimit) * 100;
        const areaPercentage = (this.openTopoStats.totalAreaRequested / this.openTopoStats.areaLimit) * 100;
        const maxPercentage = Math.max(callsPercentage, areaPercentage);

        if (maxPercentage >= 95) return 'DANGER';
        if (maxPercentage >= 90) return 'CRITICAL';
        if (maxPercentage >= 75) return 'WARNING';
        return 'OK';
    }

    /**
     * Get quota status level
     */
    getQuotaStatusLevel(percentage) {
        if (percentage >= 95) return 'DANGER';
        if (percentage >= 90) return 'CRITICAL';
        if (percentage >= 75) return 'WARNING';
        return 'OK';
    }

    /**
     * Check for quota alerts
     */
    checkQuotaAlerts(endpointKey) {
        const quota = this.orsQuotas[endpointKey];
        const percentage = quota.used / quota.limit;

        // Check if we've already alerted for this level
        const alertKey = `${endpointKey}-${this.getQuotaStatusLevel(percentage * 100)}`;
        if (this.alertHistory.has(alertKey)) {
            return; // Already alerted
        }

        if (percentage >= this.alertThresholds.danger) {
            console.error(`🚨 DANGER: ORS ${endpointKey} at ${(percentage * 100).toFixed(1)}% (${quota.used}/${quota.limit})`);
            this.alertHistory.set(alertKey, Date.now());
        } else if (percentage >= this.alertThresholds.critical) {
            console.error(`⚠️  CRITICAL: ORS ${endpointKey} at ${(percentage * 100).toFixed(1)}% (${quota.used}/${quota.limit})`);
            this.alertHistory.set(alertKey, Date.now());
        } else if (percentage >= this.alertThresholds.warning) {
            console.warn(`⚠️  WARNING: ORS ${endpointKey} at ${(percentage * 100).toFixed(1)}% (${quota.used}/${quota.limit})`);
            this.alertHistory.set(alertKey, Date.now());
        }
    }

    /**
     * Get rate limit status (per minute)
     */
    getRateStatus() {
        const orsRates = {};
        
        Object.keys(this.rateTracking.ors).forEach(key => {
            const calls = this.rateTracking.ors[key];
            const quota = this.orsQuotas[key];
            const callsPerMinute = calls.length;
            const percentage = (callsPerMinute / quota.perMinute * 100).toFixed(1);

            orsRates[key] = {
                callsPerMinute: callsPerMinute,
                limit: quota.perMinute,
                percentage: parseFloat(percentage),
                status: callsPerMinute >= quota.perMinute ? 'EXCEEDED' : 'OK'
            };
        });

        const openTopoCallsPerMinute = this.rateTracking.openTopo.calls.length;
        const openTopoDataPerMinute = this.rateTracking.openTopo.dataTransfer
            .reduce((sum, item) => sum + item.size, 0);

        return {
            openRouteService: orsRates,
            openTopography: {
                callsPerMinute: openTopoCallsPerMinute,
                dataMBPerMinute: (openTopoDataPerMinute / 1024 / 1024).toFixed(2),
                hasRateLimits: false
            }
        };
    }

    /**
     * Clean old rate tracking data (older than 1 minute)
     */
    cleanOldRateData(array) {
        const oneMinuteAgo = Date.now() - 60000;
        while (array.length > 0 && array[0] < oneMinuteAgo) {
            array.shift();
        }
    }

    /**
     * Normalize endpoint key
     */
    normalizeEndpointKey(endpoint) {
        const mapping = {
            'directions': 'directionsV2',
            'directionsV2': 'directionsV2',
            'export': 'exportV2',
            'isochrones': 'isochronesV2',
            'matrix': 'matrixV2',
            'snap': 'snapV2',
            'elevation-line': 'elevationLine',
            'elevation-point': 'elevationPoint',
            'geocode-autocomplete': 'geocodeAutocomplete',
            'geocode-reverse': 'geocodeReverse',
            'geocode-search': 'geocodeSearch',
            'optimization': 'optimization',
            'pois': 'pois'
        };

        return mapping[endpoint] || endpoint;
    }

    /**
     * Get next reset date (1st of next month)
     */
    getNextResetDate() {
        const now = new Date();
        const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
        return nextMonth;
    }

    /**
     * Get next daily reset date (midnight tonight)
     */
    getNextDailyResetDate() {
        const now = new Date();
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        return tomorrow;
    }

    /**
     * Export quota data for logging/monitoring
     */
    exportQuotaData() {
        return {
            timestamp: new Date().toISOString(),
            quotaStatus: this.getQuotaStatus(),
            rateStatus: this.getRateStatus(),
            alerts: Array.from(this.alertHistory.keys())
        };
    }
}

// Singleton instance
const quotaTracker = new QuotaTracker();

module.exports = quotaTracker;
