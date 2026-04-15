/**
 * Fractal Box-Counting Analysis for Terrain Complexity
 * Implements multi-scale terrain analysis per SOO Objective 1
 *
 * This module calculates the fractal dimension of terrain surfaces using the
 * Differential Box-Counting (DBC) method. The fractal dimension D quantifies
 * terrain complexity on a scale from 2.0 (perfectly flat) to 3.0 (extremely rugged).
 *
 * Key Concepts:
 * - Fractal Dimension (D): Measures how completely a fractal fills space
 * - For terrain surfaces (2D manifolds in 3D space): 2.0 ≤ D ≤ 3.0
 * - D = 2.0: Flat plane (Euclidean surface)
 * - D = 2.1-2.3: Gentle rolling terrain
 * - D = 2.3-2.5: Typical mountainous terrain
 * - D = 2.5-2.7: Highly complex mountains
 * - D = 2.7-3.0: Extremely rugged terrain
 *
 * Algorithm: Differential Box-Counting Method (Sarkar & Chaudhuri, 1994)
 * 1. Normalize elevation data to [0,1] range
 * 2. Divide terrain into boxes of increasing size (2, 4, 8, 16, ...)
 * 3. Count vertical boxes needed to cover elevation variation in each horizontal box
 * 4. Calculate fractal dimension from log-log plot of box count vs box size
 *
 * References:
 * - Mandelbrot, B. (1983). The Fractal Geometry of Nature
 * - Sarkar & Chaudhuri (1994). "An efficient differential box-counting approach"
 * - Riley, S. J., et al. (1999). Terrain Ruggedness Index
 * - Mark, D. M., & Aronson, P. B. (1984). Scale-dependent fractal dimensions
 *
 * @author FracAdapt Development Team
 * @date 2025-12-05
 * @version 2.0 - Fixed vertical box height calculation for accurate fractal dimensions
 */

class FractalTerrainAnalyzer {
    constructor(elevationGrid, header) {
        this.grid = elevationGrid;
        this.header = header;
        this.nrows = header.nrows;
        this.ncols = header.ncols;
        this.cellsize = header.cellsize;
        this.nodata = header.nodata_value;
        
        // Store original dimensions for proper box-counting scaling
        this.originalRows = header.nrows;
        this.originalCols = header.ncols;
        
        // Downsample if grid is too large (prevent stack overflow)
        const MAX_GRID_SIZE = 512;
        if (this.nrows > MAX_GRID_SIZE || this.ncols > MAX_GRID_SIZE) {
            console.log(`⚠️  Grid too large (${this.nrows}x${this.ncols}), downsampling to ${MAX_GRID_SIZE}x${MAX_GRID_SIZE}...`);
            this.downsample(MAX_GRID_SIZE);
        }
    }
    
    /**
     * Downsample large grids to prevent memory issues
     */
    downsample(targetSize) {
        const rowStep = Math.ceil(this.nrows / targetSize);
        const colStep = Math.ceil(this.ncols / targetSize);
        
        // Store downsampling ratio for fractal calculation adjustment
        this.downsamplingRatio = Math.max(rowStep, colStep);
        
        const downsampledGrid = [];
        for (let i = 0; i < this.nrows; i += rowStep) {
            const row = [];
            for (let j = 0; j < this.ncols; j += colStep) {
                row.push(this.grid[i][j]);
            }
            downsampledGrid.push(row);
        }
        
        this.grid = downsampledGrid;
        this.nrows = downsampledGrid.length;
        this.ncols = downsampledGrid[0].length;
        this.cellsize = this.cellsize * Math.max(rowStep, colStep);
        
        console.log(`✅ Downsampled to ${this.nrows}x${this.ncols} (ratio: ${this.downsamplingRatio}x)`);
    }
    
    /**
     * Complete terrain analysis per SBIR SOO
     * Returns all metrics needed for Phase I evaluation
     */
    analyzeComprehensive() {
        console.log('🔬 Starting comprehensive terrain analysis...');
        
        // 1. Fractal dimension via box-counting (SOO Objective 1)
        const fractalResults = this.calculateFractalDimension();
        
        // 2. Slope analysis from elevation gradients
        const slopeMetrics = this.calculateSlopeMetrics();
        
        // 3. Terrain Ruggedness Index (Riley et al., 1999)
        const tri = this.calculateTerrainRuggednessIndex();
        
        // 4. Surface roughness and curvature
        const surfaceMetrics = this.calculateSurfaceMetrics();
        
        // 5. Statistical summary
        const statistics = this.calculateStatistics();
        
        const results = {
            // Fractal metrics (SOO Objective 1 - Box Counting)
            fractal: {
                dimension: fractalResults.fractal_dimension,
                complexity_score: fractalResults.complexity_score,
                box_counting_data: fractalResults.box_counting_data,
                interpretation: this.interpretFractalDimension(fractalResults.fractal_dimension)
            },
            
            // Slope metrics (critical for vehicle stress)
            slope: {
                max_slope_degrees: slopeMetrics.max_slope,
                avg_slope_degrees: slopeMetrics.avg_slope,
                median_slope_degrees: slopeMetrics.median_slope,
                slope_std_dev: slopeMetrics.std_dev,
                steep_sections_percent: slopeMetrics.steep_percent,  // % of area >15°
                grade_classification: this.classifyGrade(slopeMetrics.max_slope)
            },
            
            // Roughness (SOO - terrain complexity)
            roughness: {
                terrain_ruggedness_index: tri,
                surface_roughness_m: surfaceMetrics.roughness,
                curvature_index: surfaceMetrics.curvature,
                interpretation: this.interpretRuggedness(tri)
            },
            
            // Elevation statistics
            elevation: {
                min_m: statistics.min,
                max_m: statistics.max,
                range_m: statistics.range,
                mean_m: statistics.mean,
                std_dev_m: statistics.std_dev
            },
            
            // Traversability assessment
            traversability: {
                tti_score: this.calculateTTI(fractalResults.complexity_score, slopeMetrics.max_slope, tri),
                accessibility_score: this.calculateAccessibility(slopeMetrics, tri),
                risk_level: this.assessRisk(slopeMetrics.max_slope, tri, fractalResults.complexity_score)
            },
            
            // Metadata
            metadata: {
                grid_size: `${this.nrows}x${this.ncols}`,
                total_points: this.nrows * this.ncols,
                resolution_m: 30,
                source: 'SRTM-30m',
                analysis_timestamp: new Date().toISOString()
            }
        };
        
        console.log('✅ Terrain analysis complete:', {
            fractal_dim: results.fractal.dimension.toFixed(3),
            max_slope: results.slope.max_slope_degrees.toFixed(1) + '°',
            TRI: results.roughness.terrain_ruggedness_index.toFixed(2),
            TTI: results.traversability.tti_score
        });
        
        return results;
    }
    
    /**
     * Calculate fractal dimension using box-counting method
     * Core algorithm for SOO Objective 1
     */
    calculateFractalDimension() {
        // Normalize elevation to 0-1 range
        const normalized = this.normalizeGrid();

        // Box sizes: powers of 2 for efficient computation
        const boxSizes = [2, 4, 8, 16, 32, 64, 128].filter(size =>
            size < Math.min(this.nrows, this.ncols)
        );

        const counts = [];

        for (const boxSize of boxSizes) {
            const count = this.countOccupiedBoxes(normalized, boxSize);
            counts.push(count);
        }
        
        // Linear regression on log-log plot: log(N) = -D * log(ε) + C
        const logBoxSizes = boxSizes.map(s => Math.log(s));
        const logCounts = counts.map(c => Math.log(c));
        
        const { slope, intercept } = this.linearRegression(logBoxSizes, logCounts);
        
        // For terrain surfaces (2D manifolds in 3D space):
        // The slope of log(N) vs log(1/ε) gives the fractal dimension
        // Since we use log(ε) instead of log(1/ε), we take negative slope
        const fractalDimension = -slope;
        
        // Validate fractal dimension
        console.log('📐 Fractal Dimension Calculation:');
        console.log(`   Grid dimensions: ${this.nrows}x${this.ncols}`);
        console.log(`   Original dimensions: ${this.originalRows}x${this.originalCols}`);
        console.log(`   Downsampling ratio: ${this.downsamplingRatio || 'none'}`);
        console.log(`   Box sizes: ${boxSizes.join(', ')}`);
        console.log(`   Counts: ${counts.join(', ')}`);
        console.log(`   Log(box sizes): ${logBoxSizes.map(v => v.toFixed(3)).join(', ')}`);
        console.log(`   Log(counts): ${logCounts.map(v => v.toFixed(3)).join(', ')}`);
        console.log(`   Slope: ${slope.toFixed(4)}`);
        console.log(`   Fractal Dimension (raw): ${fractalDimension.toFixed(4)}`);
        
        // Theoretical range for terrain surfaces (2D manifolds in 3D space): 2.0 - 3.0
        // D = 2.0: Perfectly flat plane (Euclidean surface)
        // D = 2.1-2.3: Gentle rolling terrain
        // D = 2.3-2.5: Typical natural terrain (mountains, valleys)
        // D = 2.5-2.7: Highly complex mountainous terrain
        // D = 2.7-3.0: Extremely rugged terrain (approaching space-filling)
        // D > 3.0: Physically impossible for surfaces (indicates calculation error)
        
        let validatedDimension = fractalDimension;
        let dimensionNote = null;
        
        // Validate against theoretical range
        if (fractalDimension < 2.0) {
            console.warn(`⚠️  Fractal dimension ${fractalDimension.toFixed(3)} < 2.0 (below theoretical minimum for surfaces)`);
            console.warn(`    This indicates very flat terrain with minimal elevation variation relative to horizontal extent.`);
            dimensionNote = 'Below theoretical minimum for surfaces - terrain is exceptionally flat';
            // Accept the value as-is for very flat terrain
        } else if (fractalDimension > 3.0) {
            console.warn(`⚠️  Fractal dimension ${fractalDimension.toFixed(3)} > 3.0 (above theoretical maximum)`);
            console.warn(`    This may indicate extremely rugged terrain or data artifacts.`);
            dimensionNote = 'Above theoretical maximum - extremely rugged terrain';
            // Accept the value as-is
        } else {
            console.log(`   ✅ Dimension in valid range [2.0, 3.0]`);
        }
        
        // Normalize to complexity score (0-100)
        // Maps fractal dimension to a 0-100 scale for easy interpretation
        //
        // Scaling rationale:
        // D = 2.0 → 0% complexity (flat plane, minimal elevation variation)
        // D = 2.25 → 50% complexity (typical varied terrain, rolling hills)
        // D = 2.5 → 100% complexity (mountainous terrain, high elevation variation)
        // D > 2.5 → capped at 100% (extremely rugged terrain)
        //
        // Formula: ComplexityScore = ((D - 2.0) / 0.5) × 100
        // This linear mapping assumes a range of 0.5 (from 2.0 to 2.5) covers
        // the full spectrum from flat to mountainous terrain.
        const complexityScore = Math.min(100, Math.max(0, ((validatedDimension - 2.0) / 0.5) * 100));
        
        console.log(`   Validated Dimension: ${validatedDimension.toFixed(4)}`);
        console.log(`   Complexity Score: ${complexityScore.toFixed(1)}/100`);
        if (dimensionNote) {
            console.log(`   Note: ${dimensionNote}`);
        }
        
        return {
            fractal_dimension: validatedDimension,
            complexity_score: complexityScore,
            dimension_note: dimensionNote,
            box_counting_data: {
                box_sizes: boxSizes,
                counts: counts,
                log_box_sizes: logBoxSizes,
                log_counts: logCounts,
                slope: slope,
                intercept: intercept
            }
        };
    }
    
    /**
     * Normalize elevation grid to 0-1 range
     * Optimized for large grids (avoids spread operator)
     */
    normalizeGrid() {
        // Find min/max without spreading (avoids stack overflow)
        let min = Infinity;
        let max = -Infinity;
        
        for (let i = 0; i < this.nrows; i++) {
            for (let j = 0; j < this.ncols; j++) {
                const val = this.grid[i]?.[j];
                if (val !== undefined && val !== this.nodata) {
                    if (val < min) min = val;
                    if (val > max) max = val;
                }
            }
        }
        
        const range = max - min;
        
        if (range === 0) {
            // Flat terrain - return zero grid
            const zeroGrid = [];
            for (let i = 0; i < this.nrows; i++) {
                const row = new Array(this.ncols).fill(0);
                zeroGrid.push(row);
            }
            return zeroGrid;
        }
        
        // Normalize efficiently
        const normalized = [];
        for (let i = 0; i < this.nrows; i++) {
            const row = [];
            for (let j = 0; j < this.ncols; j++) {
                const val = this.grid[i]?.[j];
                if (val !== undefined && val !== this.nodata) {
                    row.push((val - min) / range);
                } else {
                    row.push(0);
                }
            }
            normalized.push(row);
        }
        
        return normalized;
    }
    
    /**
     * Count boxes for terrain surface using proper 3D box-counting
     * Implements the differential box-counting method for surfaces
     * 
     * For terrain surfaces (2D manifolds in 3D space):
     * - Divide horizontal plane into boxes of size ε × ε
     * - For each box, calculate how many vertical boxes of height ε are needed
     *   to cover the elevation range within that horizontal box
     * - Sum all vertical boxes across all horizontal boxes
     * 
     * This gives D in range [2.0, 3.0]:
     * - D = 2.0: Flat plane (1 vertical box per horizontal box)
     * - D = 2.5: Typical terrain (elevation varies, needs multiple vertical boxes)
     * - D = 3.0: Extremely rough (many vertical boxes needed)
     * 
     * Reference: 
     * - Mandelbrot (1983), The Fractal Geometry of Nature, Chapter 12
     * - Sarkar & Chaudhuri (1994), "An efficient differential box-counting approach"
     * - Mark & Aronson (1984), Mathematical Geology 16(7):671-683
     */
    countOccupiedBoxes(normalized, boxSize) {
        const nBoxesRow = Math.floor(this.nrows / boxSize);
        const nBoxesCol = Math.floor(this.ncols / boxSize);

        // Total number of vertical boxes needed to cover the surface
        let totalBoxes = 0;
        
        // For each horizontal box in the grid
        for (let i = 0; i < nBoxesRow; i++) {
            for (let j = 0; j < nBoxesCol; j++) {
                // Find min and max elevation in this horizontal box
                let minVal = Infinity;
                let maxVal = -Infinity;
                let hasData = false;
                
                for (let bi = 0; bi < boxSize; bi++) {
                    for (let bj = 0; bj < boxSize; bj++) {
                        const row = i * boxSize + bi;
                        const col = j * boxSize + bj;
                        
                        if (row < this.nrows && col < this.ncols) {
                            const val = normalized[row]?.[col];
                            if (val !== undefined && val !== null) {
                                minVal = Math.min(minVal, val);
                                maxVal = Math.max(maxVal, val);
                                hasData = true;
                            }
                        }
                    }
                }
                
                if (!hasData) continue;
                
                // Calculate number of vertical boxes needed
                // The elevation range is in normalized units [0, 1]
                // We need to scale this by the grid size to get proper box counts
                
                // For a grid of size N×N with box size ε:
                // - Horizontal boxes: (N/ε)²
                // - Vertical extent: normalized to [0, 1]
                // - Vertical box size: ε/N (to maintain cubic boxes)
                
                const elevationRange = maxVal - minVal;
                
                // CRITICAL FIX: Proper vertical box size for 3D box-counting
                // For terrain surfaces, we need to scale the vertical box size properly
                // The vertical extent should be normalized to [0,1]
                // This ensures proper 3D box-counting where D is in range [2.0, 3.0]

                // ============================================================
                // CRITICAL: Differential Box-Counting (DBC) Implementation
                // ============================================================
                //
                // This is the core of the fractal dimension calculation.
                // The vertical box height formula determines whether we get
                // valid fractal dimensions in the range [2.0, 3.0].
                //
                // Differential Box-Counting Method:
                // For each horizontal grid cell of size s×s, calculate how many
                // vertical boxes of height h are needed to cover the elevation
                // variation within that cell.
                //
                // Classic DBC formula: nr = ceil((max - min) / h)
                // Where:
                // - nr = number of vertical boxes for this horizontal cell
                // - max - min = elevation range in this cell (normalized to [0,1])
                // - h = vertical box height
                //
                // Key Insight: Maintaining Cubic Boxes Across Scales
                // ===================================================
                // For proper fractal scaling, we need cubic boxes (s×s×s) at all scales.
                // Since elevation is normalized to [0,1] and the grid has dimension N×M,
                // the vertical box height must be:
                //
                //   h = s / max(N,M)
                //
                // This ensures:
                // 1. When box size doubles (s → 2s), vertical box height doubles (h → 2h)
                // 2. Boxes remain cubic at all scales (aspect ratio maintained)
                // 3. Fractal dimension falls in valid range [2.0, 3.0] for surfaces
                //
                // Example for 310×236 grid:
                // - boxSize=2:   verticalBoxHeight = 2/310 = 0.0065
                // - boxSize=4:   verticalBoxHeight = 4/310 = 0.0129
                // - boxSize=128: verticalBoxHeight = 128/310 = 0.4129
                //
                // Result: Proper scaling gives fractal dimensions ~2.0-2.5 for typical terrain

                const maxGridDim = Math.max(this.nrows, this.ncols);

                // Calculate vertical box height (scales proportionally with horizontal box size)
                const verticalBoxHeight = boxSize / maxGridDim;

                // Calculate number of vertical boxes needed to cover elevation range
                // - elevationRange is in [0,1] (normalized elevation)
                // - verticalBoxHeight is the height of each vertical box
                // - We need at least 1 box even for perfectly flat areas
                const numVerticalBoxes = Math.max(1, Math.ceil(elevationRange / verticalBoxHeight));

                totalBoxes += numVerticalBoxes;
            }
        }

        return totalBoxes;
    }
    
    /**
     * Calculate slope metrics from elevation gradients
     */
    calculateSlopeMetrics() {
        const slopes = [];
        const metersPerDegree = 111320;  // At equator
        const dx = this.cellsize * metersPerDegree;  // Cell size in meters
        
        for (let i = 1; i < this.nrows - 1; i++) {
            for (let j = 1; j < this.ncols - 1; j++) {
                const z = this.grid[i]?.[j];
                const z_right = this.grid[i]?.[j + 1];
                const z_bottom = this.grid[i + 1]?.[j];
                
                if (z !== undefined && z !== this.nodata &&
                    z_right !== undefined && z_right !== this.nodata &&
                    z_bottom !== undefined && z_bottom !== this.nodata) {
                    
                    // Calculate gradients
                    const dz_dx = (z_right - z) / dx;
                    const dz_dy = (z_bottom - z) / dx;
                    
                    // Slope in degrees
                    const slope_rad = Math.atan(Math.sqrt(dz_dx * dz_dx + dz_dy * dz_dy));
                    const slope_deg = slope_rad * 180 / Math.PI;
                    
                    slopes.push(slope_deg);
                }
            }
        }
        
        slopes.sort((a, b) => a - b);
        
        const sum = slopes.reduce((a, b) => a + b, 0);
        const mean = sum / slopes.length;
        const variance = slopes.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / slopes.length;
        
        // Count steep sections (>15 degrees)
        const steepCount = slopes.filter(s => s > 15).length;
        const steepPercent = (steepCount / slopes.length) * 100;
        
        return {
            max_slope: slopes[slopes.length - 1],
            min_slope: slopes[0],
            avg_slope: mean,
            median_slope: slopes[Math.floor(slopes.length / 2)],
            std_dev: Math.sqrt(variance),
            steep_percent: steepPercent
        };
    }
    
    /**
     * Calculate Terrain Ruggedness Index (Riley et al., 1999)
     * TRI = sqrt(Σ(z_center - z_neighbor)²)
     */
    calculateTerrainRuggednessIndex() {
        let sumSquaredDiff = 0;
        let count = 0;
        
        for (let i = 1; i < this.nrows - 1; i++) {
            for (let j = 1; j < this.ncols - 1; j++) {
                const center = this.grid[i]?.[j];
                
                if (center === undefined || center === this.nodata) continue;
                
                // 8 neighbors
                const neighbors = [
                    this.grid[i-1]?.[j-1], this.grid[i-1]?.[j], this.grid[i-1]?.[j+1],
                    this.grid[i]?.[j-1],                        this.grid[i]?.[j+1],
                    this.grid[i+1]?.[j-1], this.grid[i+1]?.[j], this.grid[i+1]?.[j+1]
                ];
                
                for (const neighbor of neighbors) {
                    if (neighbor !== undefined && neighbor !== this.nodata) {
                        sumSquaredDiff += Math.pow(center - neighbor, 2);
                        count++;
                    }
                }
            }
        }
        
        return Math.sqrt(sumSquaredDiff / count);
    }
    
    /**
     * Calculate surface metrics (roughness, curvature)
     */
    calculateSurfaceMetrics() {
        const roughnesses = [];
        const curvatures = [];
        const metersPerDegree = 111320;
        const dx = this.cellsize * metersPerDegree;
        
        for (let i = 2; i < this.nrows - 2; i++) {
            for (let j = 2; j < this.ncols - 2; j++) {
                const z = this.grid[i]?.[j];
                
                if (z === undefined || z === this.nodata) continue;
                
                // First derivatives (slope)
                const z_left = this.grid[i]?.[j-1];
                const z_right = this.grid[i]?.[j+1];
                const z_top = this.grid[i-1]?.[j];
                const z_bottom = this.grid[i+1]?.[j];
                
                if ([z_left, z_right, z_top, z_bottom].some(v => v === undefined || v === this.nodata)) {
                    continue;
                }
                
                const dz_dx = (z_right - z_left) / (2 * dx);
                const dz_dy = (z_bottom - z_top) / (2 * dx);
                
                // Roughness: magnitude of gradient
                const roughness = Math.sqrt(dz_dx * dz_dx + dz_dy * dz_dy);
                roughnesses.push(roughness);
                
                // Second derivatives (curvature)
                const z_ll = this.grid[i]?.[j-2];
                const z_rr = this.grid[i]?.[j+2];
                const z_tt = this.grid[i-2]?.[j];
                const z_bb = this.grid[i+2]?.[j];
                
                if ([z_ll, z_rr, z_tt, z_bb].some(v => v === undefined || v === this.nodata)) {
                    continue;
                }
                
                const d2z_dx2 = (z_rr - 2*z + z_ll) / (4 * dx * dx);
                const d2z_dy2 = (z_bb - 2*z + z_tt) / (4 * dx * dx);
                
                // Mean curvature
                const curvature = Math.abs((d2z_dx2 + d2z_dy2) / 2);
                curvatures.push(curvature);
            }
        }
        
        const avgRoughness = roughnesses.reduce((a,b) => a+b, 0) / roughnesses.length;
        const avgCurvature = curvatures.reduce((a,b) => a+b, 0) / curvatures.length;
        
        return {
            roughness: avgRoughness,
            curvature: avgCurvature,
            roughness_index: Math.min(100, avgRoughness * 1000),  // Scale to 0-100
            curvature_index: Math.min(100, avgCurvature * 10000)  // Scale to 0-100
        };
    }
    
    /**
     * Calculate basic elevation statistics
     * Optimized to avoid spread operators (prevents stack overflow)
     */
    calculateStatistics() {
        let min = Infinity;
        let max = -Infinity;
        let sum = 0;
        let count = 0;
        
        // Single pass for min, max, sum, count
        for (let i = 0; i < this.nrows; i++) {
            for (let j = 0; j < this.ncols; j++) {
                const val = this.grid[i]?.[j];
                if (val !== undefined && val !== this.nodata) {
                    if (val < min) min = val;
                    if (val > max) max = val;
                    sum += val;
                    count++;
                }
            }
        }
        
        const mean = sum / count;
        
        // Second pass for variance
        let sumSquaredDiff = 0;
        for (let i = 0; i < this.nrows; i++) {
            for (let j = 0; j < this.ncols; j++) {
                const val = this.grid[i]?.[j];
                if (val !== undefined && val !== this.nodata) {
                    sumSquaredDiff += Math.pow(val - mean, 2);
                }
            }
        }
        
        const variance = sumSquaredDiff / count;
        
        return {
            min: min,
            max: max,
            range: max - min,
            mean: mean,
            std_dev: Math.sqrt(variance)
        };
    }
    
    /**
     * Calculate Terrain Traversability Index (TTI)
     * Combines fractal complexity, slope, and roughness
     */
    calculateTTI(complexityScore, maxSlope, tri) {
        // Invert complexity and slope (higher values = harder to traverse)
        const slopeFactor = Math.max(0, 100 - maxSlope * 2);  // Steep slopes reduce TTI
        const complexityFactor = 100 - complexityScore;       // High complexity reduces TTI
        const roughnessFactor = Math.max(0, 100 - tri);       // High roughness reduces TTI
        
        // Weighted average
        const tti = (slopeFactor * 0.4 + complexityFactor * 0.3 + roughnessFactor * 0.3);
        
        return Math.round(Math.max(0, Math.min(100, tti)));
    }
    
    /**
     * Calculate accessibility score
     */
    calculateAccessibility(slopeMetrics, tri) {
        // Lower slopes and roughness = higher accessibility
        const slopeScore = Math.max(0, 100 - slopeMetrics.avg_slope * 5);
        const roughnessScore = Math.max(0, 100 - tri * 2);
        
        return Math.round((slopeScore + roughnessScore) / 2);
    }
    
    /**
     * Assess operational risk level
     */
    assessRisk(maxSlope, tri, complexityScore) {
        const riskScore = (maxSlope * 0.4) + (tri * 0.3) + (complexityScore * 0.3);
        
        if (riskScore > 70) return { level: 'High', score: Math.round(riskScore), color: 'red' };
        if (riskScore > 40) return { level: 'Moderate', score: Math.round(riskScore), color: 'yellow' };
        return { level: 'Low', score: Math.round(riskScore), color: 'green' };
    }
    
    /**
     * Classify terrain grade based on max slope
     */
    classifyGrade(maxSlope) {
        if (maxSlope > 25) return 'Extreme (>25°)';
        if (maxSlope > 15) return 'Steep (15-25°)';
        if (maxSlope > 8) return 'Moderate (8-15°)';
        if (maxSlope > 3) return 'Gentle (3-8°)';
        return 'Flat (<3°)';
    }
    
    /**
     * Interpret fractal dimension
     */
    interpretFractalDimension(D) {
        if (D > 2.4) return 'Highly complex mountainous terrain';
        if (D > 2.3) return 'Complex varied terrain';
        if (D > 2.2) return 'Moderate complexity';
        if (D > 2.1) return 'Low complexity';
        return 'Very flat terrain';
    }
    
    /**
     * Interpret TRI value
     */
    interpretRuggedness(tri) {
        if (tri > 50) return 'Extremely rugged';
        if (tri > 20) return 'Highly rugged';
        if (tri > 10) return 'Moderately rugged';
        if (tri > 5) return 'Slightly rugged';
        return 'Smooth terrain';
    }
    
    /**
     * Linear regression helper
     */
    linearRegression(x, y) {
        const n = x.length;
        const sumX = x.reduce((a, b) => a + b, 0);
        const sumY = y.reduce((a, b) => a + b, 0);
        const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
        const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);
        
        const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
        const intercept = (sumY - slope * sumX) / n;
        
        return { slope, intercept };
    }
}

module.exports = FractalTerrainAnalyzer;

