var ksb1 = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Arun_Boundary"),
    ksb2 = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/DudhKoshi_Boundary"),
    ksb3 = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Indrawati_Boundary"),
    ksb4 = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Likhu_Boundary"),
    ksb5 = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Sunkoshi_Boundary"),
    ksb6 = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Tamakoshi_Boundary"),
    ksb7 = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Tamor_Boundary");

/*****************************************************************

 * KOSHI RIVER BASIN — SOIL EROSION UNDER CMIP6   (v2 — bugfixes)

 *  - maxPixelsPerRegion  (was maxPixels)

 *  - pow() in expressions (^  is bitwise XOR in GEE)

 *  - SoilGrids 0-30 cm composite (no '0-30cm' single band)

 *  - ee.List(periodList.get(...))  instead of ee.Dictionary(...)

 *****************************************************************/


// =============================================================

// 1. SUB-BASIN BOUNDARIES

// =============================================================

var arun      = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Arun_Boundary");

var dudhKoshi = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/DudhKoshi_Boundary");

var indrawati = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Indrawati_Boundary");

var likhu     = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Likhu_Boundary");

var sunkoshi  = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Sunkoshi_Boundary");

var tamakoshi = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Tamakoshi_Boundary");

var tamor     = ee.FeatureCollection("projects/virtual-bonito-501704-t2/assets/Tamor_Boundary");


var basins = ee.FeatureCollection([

  arun.map(function(f){return f.set('Basin','Arun');}).first(),

  dudhKoshi.map(function(f){return f.set('Basin','Dudh Koshi');}).first(),

  indrawati.map(function(f){return f.set('Basin','Indrawati');}).first(),

  likhu.map(function(f){return f.set('Basin','Likhu');}).first(),

  sunkoshi.map(function(f){return f.set('Basin','Sunkoshi');}).first(),

  tamakoshi.map(function(f){return f.set('Basin','Tamakoshi');}).first(),

  tamor.map(function(f){return f.set('Basin','Tamor');}).first()

]);

var koshi = basins;

print('Sub-basins:', basins);

Map.centerObject(basins, 8);

Map.addLayer(basins.style({color:'black', width:2, fillColor:'00000000'}), {}, 'Sub-basins');


// =============================================================

// 2. STATIC FACTORS (DEM, K, LS, C, P)

// =============================================================

var dem    = ee.Image('USGS/SRTMGL1_003').clip(koshi);

var slope  = ee.Terrain.slope(dem);

var aspect = ee.Terrain.aspect(dem);

var slopeR = slope.multiply(Math.PI).divide(180);

Map.addLayer(dem,   {min:300, max:8500, palette:['#2166ac','#67a9cf','#d1e5f0','#f7f7f7','#fddbc7','#ef8a62','#b2182b']}, 'DEM');

Map.addLayer(slope, {min:0,   max:60,   palette:['white','yellow','orange','red']}, 'Slope');


// ---- 2.1 LS factor (Moore & Burch / Desmet-Govers hybrid) ----

//  ⚠  Use pow(...) in expressions — the ^ operator is bitwise XOR.

var flowAcc = ee.Image("MERIT/Hydro/v1_0_1")

                .select('upg')

                .clip(koshi)

                .toFloat();                      // integer -> float

var contrArea = flowAcc.multiply(30);            // pixels * 30 m cellSize

var sinSlope  = slopeR.sin();


var LS = ee.Image().expression(

    'pow(A / 22.13, 0.4) * pow(sin(x) / 0.0896, 1.3)',

    {'A': contrArea, 'x': slopeR}

).rename('LS').float().max(0);

Map.addLayer(LS.clip(koshi), {min:0, max:50, palette:['white','yellow','orange','red']}, 'LS Factor');


// ---- 2.2 K factor from SoilGrids (0-30 cm weighted composite) ----

//  Available bands: _0-5cm_, _5-15cm_, _15-30cm_, _30-60cm_, _60-100cm_, _100-200cm_

//  We weight by layer thickness to get 0-30 cm mean.

function sgComposite(variable) {

  var s  = ee.Image("projects/soilgrids-isric/" + variable + "_mean");

  var b1 = s.select(variable + '_0-5cm_mean');

  var b2 = s.select(variable + '_5-15cm_mean');

  var b3 = s.select(variable + '_15-30cm_mean');

  // layer thicknesses 5, 10, 15 cm

  return b1.multiply(5).add(b2.multiply(10)).add(b3.multiply(15)).divide(30)

           .rename(variable);

}

var sand = sgComposite('sand');   // g/kg

var silt = sgComposite('silt');

var clay = sgComposite('clay');

var soc  = sgComposite('soc');    // g/kg

var om   = soc.multiply(1.724).rename('OM');     // SOC -> organic matter (%)


// EPIC K (Williams 1995) — uses sand/silt/clay in % and OM in %

//  (SoilGrids gives g/kg, so divide by 10 to get %)

var K = ee.Image().expression(

    "0.1317 * ( exp(0.0354 * OM_pct) " +

    "* (1.0 - 0.0258 * ORGM_pct) " +

    "* (0.0256 * sand_pct + 0.0054 * silt_pct + 0.0068 * clay_pct) )",

    {

      'OM_pct'  : om.divide(10),

      'ORGM_pct': om.divide(10),

      'sand_pct': sand.divide(10),

      'silt_pct': silt.divide(10),

      'clay_pct': clay.divide(10)

    }

).rename('K').float().max(0).min(0.06);

Map.addLayer(K.clip(koshi), {min:0, max:0.05, palette:['white','yellow','orange','red','darkred']}, 'K Factor');


// ---- 2.3 C factor (WorldCover -> literature C values) ----

var worldcover = ee.ImageCollection("ESA/WorldCover/v200").first().clip(koshi);

var C = worldcover.remap(

  [10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100],

  [0.001, 0.01, 0.05, 0.20, 0.15, 0.25, 0.0, 0.0, 0.10, 0.10, 0.0]

).rename('C').float();

Map.addLayer(C.clip(koshi), {min:0, max:0.5, palette:['white','yellow','orange','red']}, 'C Factor');


// ---- 2.4 P factor ----

var P = ee.Image(1).rename('P').float();


// =============================================================

// 3. R FACTOR — HISTORICAL (CHIRPS 1995–2014)

// =============================================================

var chirps = ee.ImageCollection('UCSB-CHG/CHIRPS/DAILY')

                .filterDate('1995-01-01', '2015-01-01');

var annualP_hist = chirps.sum().clip(koshi).rename('P');


//  R = 0.562 * P - 8.12   (P in mm/yr; R in MJ mm ha-1 h-1 yr-1)

var R_hist = annualP_hist.expression('0.562 * P - 8.12', {'P': annualP_hist})

              .rename('R').float().max(0);

Map.addLayer(R_hist, {min:0, max:6000, palette:['white','yellow','orange','red','darkred']}, 'R (Historical)');


// =============================================================

// 4. HISTORICAL RUSLE

// =============================================================

var A_hist = R_hist.multiply(K).multiply(LS).multiply(C).multiply(P).rename('A');

Map.addLayer(A_hist, {min:0, max:100,

            palette:['white','#ffffb2','#fed976','#feb24c','#fd8d3c','#fc4e2a','#e31a1c','#b10026']},

            'A (Historical, t/ha/yr)');


// =============================================================

// 5. CMIP6 MULTI-MODEL ENSEMBLE

// =============================================================

var cmip6Models = [

  'ACCESS-CM2', 'ACCESS-ESM1-5', 'CanESM5',

  'MPI-ESM1-2-HR', 'MRI-ESM2-0', 'IPSL-CM6A-LR',

  'MIROC6', 'NorESM2-MM'

];

var sspList  = ['ssp126', 'ssp245', 'ssp370', 'ssp585'];


//  ⚠  Plain ee.List — no ee.Dictionary() re-wrap.

var periodList = ee.Dictionary({

  'mid': ['2041-01-01', '2060-12-31'],

  'end': ['2081-01-01', '2100-12-31']

});


//  Mean annual P (mm/yr) over a 20-year window.

//  pr is in kg m-2 s-1 (= mm/s) — daily mean rate.

//  Sum daily * 86400 = total mm over window, then /20 = mean annual mm.

function getMeanAnnualRainfall(model, scenario, start, end) {

  var ic = ee.ImageCollection('NASA/GDDP-CMIP6')

    .filter(ee.Filter.eq('model', model))

    .filter(ee.Filter.eq('scenario', scenario))

    .select('pr')

    .filterDate(start, end)

    .map(function(img){

      return img.clip(koshi).multiply(86400).copyProperties(img, ['system:time_start']);

    });

  // 20-year sum / 20 years

  return ic.sum().divide(20).rename('P').clip(koshi);

}


function getR(model, scenario, start, end) {

  var Pimg = getMeanAnnualRainfall(model, scenario, start, end);

  return Pimg.expression('0.562 * P - 8.12', {'P': Pimg})

            .rename('R').float().max(0);

}


function getErosion(model, scenario, start, end) {

  return getR(model, scenario, start, end)

         .multiply(K).multiply(LS).multiply(C).multiply(P)

         .rename('A');

}


function buildEnsemble(scenario, periodKey) {

  var dates = ee.List(periodList.get(periodKey));   // <- FIXED

  var start = ee.String(dates.get(0));

  var end   = ee.String(dates.get(1));

  var imgs  = cmip6Models.map(function(m){ return getErosion(m, scenario, start, end); });

  var col   = ee.ImageCollection.fromImages(imgs);

  return {

    mean:   col.mean().rename('A_mean'),

    median: col.median().rename('A_median'),

    stdDev: col.reduce(ee.Reducer.stdDev()).rename('A_std'),

    min:    col.min().rename('A_min'),

    max:    col.max().rename('A_max'),

    count:  col.count().rename('A_count')

  };

}


var ensembles = {};

sspList.forEach(function(ssp){

  ensembles[ssp] = {};

  ['mid','end'].forEach(function(per){

    ensembles[ssp][per] = buildEnsemble(ssp, per);

  });

});


Map.addLayer(ensembles.ssp585.end.mean,

  {min:0, max:150,

   palette:['white','#ffffb2','#fed976','#feb24c','#fd8d3c','#fc4e2a','#e31a1c','#b10026']},

  'A (SSP5-8.5 end, mean)');


// =============================================================

// 6. AGREEMENT MAP (fraction of models showing increase)

// =============================================================

function agreementMap(scenario, periodKey) {

  var dates = ee.List(periodList.get(periodKey));    // <- FIXED

  var start = ee.String(dates.get(0));

  var end   = ee.String(dates.get(1));

  var imgs  = cmip6Models.map(function(m){

    return getErosion(m, scenario, start, end).gt(A_hist).unmask(0).toFloat();

  });

  return ee.ImageCollection.fromImages(imgs).mean().rename('agreement_increase');

}

var agree_ssp585_end = agreementMap('ssp585', 'end');

Map.addLayer(agree_ssp585_end,

  {min:0, max:1, palette:['red','yellow','green']},

  'Agreement (SSP5-8.5 end, frac. of 8 models)');


// =============================================================

// 7. ZONAL STATS

// =============================================================

function zonalErosion(image, label) {

  var stats = image.reduceRegions({

    collection: basins,

    reducer: ee.Reducer.mean()

                .combine({reducer2: ee.Reducer.stdDev(), sharedInputs: true})

                .combine({reducer2: ee.Reducer.max(),   sharedInputs: true})

                .combine({reducer2: ee.Reducer.min(),   sharedInputs: true})

                .combine({reducer2: ee.Reducer.sum(),   sharedInputs: true})

                .combine({reducer2: ee.Reducer.median(),sharedInputs: true}),

    scale: 1000,

    tileScale: 4,

    maxPixelsPerRegion: 1e13   // <- FIXED (was maxPixels)

  });

  return stats.map(function(f){ return f.set('Scenario', label); });

}


var scenarioRows = [zonalErosion(A_hist, 'Historical_1995-2014')];

sspList.forEach(function(ssp){

  ['mid','end'].forEach(function(per){

    scenarioRows.push(zonalErosion(ensembles[ssp][per].mean, ssp + '_' + per));

  });

});

var zonalAll = ee.FeatureCollection(scenarioRows).flatten();

print('Sub-basin erosion table (head):', zonalAll.limit(10));

Export.table.toDrive({

  collection: zonalAll,

  description: 'SubBasin_Erosion_AllScenarios',

  fileFormat: 'CSV'

});


// =============================================================

// 8. % CHANGE vs HISTORICAL

// =============================================================

function pctChange(scenarioImg, label) {

  var pc = scenarioImg.subtract(A_hist)

              .divide(A_hist.max(0.0001))

              .multiply(100)

              .rename('pct_change');

  var stats = pc.reduceRegions({

    collection: basins,

    reducer: ee.Reducer.mean()

                .combine({reducer2:ee.Reducer.stdDev(), sharedInputs:true}),

    scale: 1000,

    tileScale: 4,

    maxPixelsPerRegion: 1e13   // <- FIXED

  });

  return stats.map(function(f){ return f.set('Scenario', label); });

}

var pctRows = [];

sspList.forEach(function(ssp){

  ['mid','end'].forEach(function(per){

    pctRows.push(pctChange(ensembles[ssp][per].mean, ssp+'_'+per+'_pctChange'));

  });

});

var pctAll = ee.FeatureCollection(pctRows).flatten();

print('Sub-basin % change (head):', pctAll.limit(10));

Export.table.toDrive({

  collection: pctAll,

  description: 'SubBasin_PercentChange_AllScenarios',

  fileFormat: 'CSV'

});


// =============================================================

// 9. HOTSPOTS — pixels with A > 50 t/ha/yr

// =============================================================

function hotspotStats(image, label) {

  var mask = image.gt(50);

  var areaImg = ee.Image.pixelArea().updateMask(mask);

  var stats = areaImg.reduceRegions({

    collection: basins,

    reducer: ee.Reducer.sum().combine({reducer2:ee.Reducer.count(), sharedInputs:true}),

    scale: 1000,

    tileScale: 4,

    maxPixelsPerRegion: 1e13   // <- FIXED

  });

  return stats.map(function(f){

    return f.set({

      'Scenario':       label,

      'HotspotArea_m2': ee.Number(f.get('sum')),

      'HotspotPixels':  ee.Number(f.get('count'))

    });

  });

}

Map.addLayer(A_hist.gt(50).selfMask(), {palette:['red']}, 'Hotspots Historical');

Map.addLayer(ensembles.ssp585.end.mean.gt(50).selfMask(), {palette:['darkred']}, 'Hotspots SSP5-8.5 end');


var hotRows = [hotspotStats(A_hist, 'Historical_1995-2014')];

sspList.forEach(function(ssp){

  ['mid','end'].forEach(function(per){

    hotRows.push(hotspotStats(ensembles[ssp][per].mean, ssp+'_'+per));

  });

});

var hotAll = ee.FeatureCollection(hotRows).flatten();

Export.table.toDrive({

  collection: hotAll,

  description: 'SubBasin_Hotspots_AllScenarios',

  fileFormat: 'CSV'

});


// =============================================================

// 10. CHARTS

// =============================================================

var erosionChart = ui.Chart.image.byRegion({

  image: ensembles.ssp585.end.mean,

  regions: basins,

  reducer: ee.Reducer.mean(),

  scale: 1000,

  xProperty: 'Basin'

}).setChartType('ColumnChart')

 .setOptions({title: 'Mean Erosion by Basin — SSP5-8.5 end-century',

              hAxis: {title: 'Sub-basin'},

              vAxis: {title: 'Soil loss (t/ha/yr)'}});

print(erosionChart);


var histChart = ui.Chart.image.histogram({

  image: A_hist, maxBuckets: 50, minBucketWidth: 5, scale: 1000

}).setOptions({title: 'Histogram of Historical Soil Erosion',

               hAxis: {title: 'Soil loss (t/ha/yr)'},

               vAxis: {title: 'Pixel count'}});

print(histChart);


var ensImg = ee.Image.cat([

  ensembles.ssp126.end.mean.rename('SSP1-2.6'),

  ensembles.ssp245.end.mean.rename('SSP2-4.5'),

  ensembles.ssp370.end.mean.rename('SSP3-7.0'),

  ensembles.ssp585.end.mean.rename('SSP5-8.5')

]);

var box = ui.Chart.image.byClass({

  image: ensImg,

  classBand: 'label',

  region: koshi,

  reducer: ee.Reducer.mean(),

  scale: 5000,

  classLabels: sspList

}).setChartType('ScatterChart')

 .setOptions({title: 'Ensemble mean erosion — end century by SSP',

              hAxis: {title: 'Scenario'},

              vAxis: {title: 'Mean erosion (t/ha/yr)'}});

print(box);


// =============================================================

// 11. EXPORTS

// =============================================================

Export.image.toDrive({image: A_hist,            description:'A_Historical_1995_2014', folder:'KoshiErosion', fileNamePrefix:'A_hist',         region: koshi, scale:1000, maxPixels:1e13});

Export.image.toDrive({image: ensembles.ssp585.end.mean, description:'A_SSP585_end_mean', folder:'KoshiErosion', fileNamePrefix:'A_ssp585_end',   region: koshi, scale:1000, maxPixels:1e13});

Export.image.toDrive({image: agree_ssp585_end,  description:'Agreement_SSP585_end',  folder:'KoshiErosion', fileNamePrefix:'agree_ssp585_end', region: koshi, scale:1000, maxPixels:1e13});

Export.image.toDrive({image: LS,                description:'LS_Factor',             folder:'KoshiErosion', fileNamePrefix:'LS',             region: koshi, scale:30,   maxPixels:1e13});

Export.image.toDrive({image: K,                 description:'K_Factor',              folder:'KoshiErosion', fileNamePrefix:'K',              region: koshi, scale:250,  maxPixels:1e13});

Export.image.toDrive({image: C,                 description:'C_Factor',              folder:'KoshiErosion', fileNamePrefix:'C',              region: koshi, scale:10,   maxPixels:1e13});


// =============================================================

// 12. LEGEND

// =============================================================

var legend = ui.Panel({style: {position: 'bottom-right', padding: '8px'}});

legend.add(ui.Label('Soil Loss (t/ha/yr)', {fontWeight:'bold'}));

var palette = ['#ffffb2','#fed976','#feb24c','#fd8d3c','#fc4e2a','#e31a1c','#b10026'];

var names   = ['0–5','5–20','20–50','50–100','100–200','200–500','>500'];

for (var i=0; i<palette.length; i++){

  legend.add(ui.Panel([

    ui.Label('', {backgroundColor: palette[i], padding:'8px', margin:'0 0 4px 0'}),

    ui.Label(names[i], {margin:'0 0 4px 6px'})

  ], ui.Panel.Layout.Flow('horizontal')));

}

Map.add(legend);


print('---- RUN COMPLETE ----');

print('CSVs: SubBasin_Erosion_AllScenarios, SubBasin_PercentChange_AllScenarios, SubBasin_Hotspots_AllScenarios');

print('Rasters: A_hist, A_ssp585_end, agree_ssp585_end, LS, K, C');
