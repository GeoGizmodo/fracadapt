import React, { useState, useEffect } from 'react';
import { Database, Upload, CheckCircle, AlertCircle } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { checkMigrationNeeded, migrateMissionsToDatabase, clearLocalStorageMissions } from '../utils/migrateMissions';

const MigrationBanner = () => {
  const [needsMigration, setNeedsMigration] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationResult, setMigrationResult] = useState(null);
  const [showBanner, setShowBanner] = useState(true);
  
  const { getThemeClasses } = useTheme();
  const themeClasses = getThemeClasses();

  useEffect(() => {
    // Check if migration is needed
    const checkMigration = () => {
      try {
        const needed = checkMigrationNeeded();
        setNeedsMigration(needed);
      } catch (error) {
        console.error('Failed to check migration status:', error);
      }
    };
    
    checkMigration();
  }, []);

  const handleMigrate = async () => {
    setIsMigrating(true);
    setMigrationResult(null);
    
    try {
      const result = await migrateMissionsToDatabase();
      setMigrationResult(result);
      
      if (result.success && result.migrated > 0) {
        // Ask if user wants to clear localStorage
        setTimeout(() => {
          const shouldClear = window.confirm(
            `✅ Successfully migrated ${result.migrated} missions to database!\n\n` +
            `Would you like to clear the old localStorage data?\n` +
            `(Recommended - your missions are now safely stored in the database)`
          );
          
          if (shouldClear) {
            clearLocalStorageMissions();
            setNeedsMigration(false);
          }
        }, 1000);
      }
    } catch (error) {
      setMigrationResult({
        success: false,
        error: error.message
      });
    } finally {
      setIsMigrating(false);
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    // Store dismissal in localStorage
    localStorage.setItem('migration-banner-dismissed', 'true');
  };

  // Don't show if dismissed or no migration needed
  if (!showBanner || !needsMigration) {
    return null;
  }

  // Don't show if already dismissed
  if (localStorage.getItem('migration-banner-dismissed') === 'true') {
    return null;
  }

  return (
    <div className={`${themeClasses.card} border-2 border-blue-500/50 rounded-xl p-4 mb-6 bg-blue-500/10`}>
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0">
          <Database className="text-blue-400" size={32} />
        </div>
        
        <div className="flex-1">
          <h3 className={`text-lg font-bold ${themeClasses.textPrimary} mb-2 flex items-center gap-2`}>
            <Upload size={20} />
            Upgrade to Database Storage
          </h3>
          
          <p className={`${themeClasses.textSecondary} text-sm mb-3`}>
            Your missions are currently stored in browser localStorage (limited to ~50-100 missions).
            Migrate to our new SQLite database for unlimited storage, better performance, and cross-device access!
          </p>
          
          <div className="flex items-center gap-3 mb-3">
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle className="text-green-400" size={16} />
              <span className={themeClasses.textSecondary}>Unlimited missions</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle className="text-green-400" size={16} />
              <span className={themeClasses.textSecondary}>Permanent storage</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle className="text-green-400" size={16} />
              <span className={themeClasses.textSecondary}>Cross-device access</span>
            </div>
          </div>
          
          {migrationResult && (
            <div className={`p-3 rounded-lg mb-3 ${
              migrationResult.success 
                ? 'bg-green-500/20 border border-green-500/30' 
                : 'bg-red-500/20 border border-red-500/30'
            }`}>
              <div className="flex items-center gap-2">
                {migrationResult.success ? (
                  <>
                    <CheckCircle className="text-green-400" size={18} />
                    <span className="text-green-400 text-sm font-semibold">
                      ✅ Successfully migrated {migrationResult.migrated} missions!
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="text-red-400" size={18} />
                    <span className="text-red-400 text-sm font-semibold">
                      ❌ Migration failed: {migrationResult.error}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
          
          <div className="flex gap-3">
            <button
              onClick={handleMigrate}
              disabled={isMigrating}
              className={`px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center gap-2 text-sm font-medium`}
            >
              {isMigrating ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Migrating...
                </>
              ) : (
                <>
                  <Upload size={16} />
                  Migrate Now
                </>
              )}
            </button>
            
            <button
              onClick={handleDismiss}
              className={`px-4 py-2 ${themeClasses.buttonSecondary} rounded-lg transition-colors text-sm`}
            >
              Remind Me Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MigrationBanner;
