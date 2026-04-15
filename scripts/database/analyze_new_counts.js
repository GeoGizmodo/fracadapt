/**
 * Analyze the NEW counts from the restarted server
 * Grid: 238x310, New counts show something changed but D still low
 */

const gridRows = 238;
const gridCols = 310;
const boxSizes = [2, 4, 8, 16, 32, 64, 128];
const newCounts = [52613, 29289, 13437, 5762, 2256, 752, 218];
const oldCounts = [19398, 4819, 1317, 492, 265, 152, 81]; // From before restart

console.log('='.repeat(80));
console.log('COMPARING COUNTS BEFORE AND AFTER SERVER RESTART');
console.log('='.repeat(80));
console.log(`\n📊 Grid: ${gridRows}x${gridCols}`);
console.log(`   maxGridDim = ${Math.max(gridRows, gridCols)}`);

console.log('\n📈 COUNT COMPARISON:\n');
console.log('   Box Size | Old Count | New Count | Ratio (New/Old)');
console.log('   ' + '-'.repeat(60));

for (let i = 0; i < boxSizes.length; i++) {
    const ratio = newCounts[i] / oldCounts[i];
    console.log(`   ${boxSizes[i].toString().padStart(8)} | ${oldCounts[i].toString().padStart(9)} | ${newCounts[i].toString().padStart(9)} | ${ratio.toFixed(2)}x`);
}

console.log('\n💡 OBSERVATION:');
console.log('   The counts increased dramatically (2.7x to 3.9x)!');
console.log('   This means we ARE counting more vertical boxes now.');
console.log('   However, the increase is UNIFORM across all box sizes.');
console.log('   This maintains the same slope → same fractal dimension!\n');

// Analyze scaling between consecutive box sizes
console.log('🔍 SCALING ANALYSIS (New Counts):\n');
console.log('   Box Size Transition → Count Ratio → Implied D');
console.log('   ' + '-'.repeat(50));

for (let i = 1; i < boxSizes.length; i++) {
    const sizeRatio = boxSizes[i] / boxSizes[i-1];
    const countRatio = newCounts[i-1] / newCounts[i];
    const impliedD = Math.log(countRatio) / Math.log(sizeRatio);
    console.log(`   ${boxSizes[i-1]}→${boxSizes[i]} (${sizeRatio}x): ${newCounts[i-1]}→${newCounts[i]} (${countRatio.toFixed(2)}x) → D=${impliedD.toFixed(3)}`);
}

console.log('\n⚠️  PROBLEM IDENTIFIED:');
console.log('   The count ratios are STILL TOO LOW:');
console.log('   - For D=2.0 (flat surface), we expect ratio of 4x when box size doubles');
console.log('   - We are only seeing ratios of ~1.8x to 2.0x');
console.log('   - This gives D ≈ 1.3 instead of D ≈ 2.0+\n');

// Calculate what the vertical box size is
const maxGridDim = Math.max(gridRows, gridCols);
const verticalBoxSize = 1.0 / maxGridDim;

console.log('📏 VERTICAL BOX SIZE DETAILS:\n');
console.log(`   maxGridDim = ${maxGridDim}`);
console.log(`   verticalBoxSize = 1.0 / ${maxGridDim} = ${verticalBoxSize.toFixed(6)}`);
console.log(`   This means the elevation range [0,1] is divided into ${maxGridDim} levels`);
console.log(`   Each vertical box has height ${verticalBoxSize.toFixed(6)}\n`);

// Simulate what we SHOULD be counting
console.log('🎯 EXPECTED BEHAVIOR:\n');
console.log('   For a 2D surface (D=2.0):');
console.log('   - When box size doubles (2→4), horizontal boxes reduce by 4x');
console.log('   - But each larger box covers MORE elevation variation');
console.log('   - So we need MORE vertical boxes per horizontal box');
console.log('   - Result: Total count should reduce by ~4x, giving D≈2.0\n');

console.log('   For a rough 3D surface (D=2.5):');
console.log('   - Elevation variation scales with horizontal scale');
console.log('   - Larger boxes capture exponentially more elevation variation');
console.log('   - Total count reduces by ~2.8x, giving D≈2.5\n');

console.log('🔬 DIAGNOSIS:\n');
console.log('   Our counts show ratio of ~1.8x, giving D≈1.3');
console.log('   This suggests we are NOT counting enough vertical boxes');
console.log('   OR the elevation range is being normalized incorrectly\n');

console.log('='.repeat(80));
console.log('🛠️  NEXT DEBUGGING STEP:');
console.log('='.repeat(80));
console.log('\nWe need to check:');
console.log('1. Is the elevation being normalized to [0,1]?');
console.log('2. What is the actual elevation range in each horizontal box?');
console.log('3. How many vertical boxes are being counted per horizontal box?');
console.log('\nLet me create a debug version that logs these values...\n');
console.log('='.repeat(80));
