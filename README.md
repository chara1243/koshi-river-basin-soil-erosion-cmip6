
# Koshi River Basin Soil Erosion Assessment Under CMIP6 Climate Scenarios

## Overview

This project assesses historical and projected future soil erosion across seven major sub-basins of the Koshi River Basin, Nepal, using the Revised Universal Soil Loss Equation (RUSLE) and CMIP6 climate projections.

The analysis is implemented using Google Earth Engine (GEE).

## Study Area

The study covers seven sub-basins:

- Arun
- Dudh Koshi
- Indrawati
- Likhu
- Sunkoshi
- Tamakoshi
- Tamor

## Methodology

The workflow includes:

1. Sub-basin boundary preparation.
2. DEM and terrain factor extraction.
3. Soil erodibility (K-factor) estimation using SoilGrids.
4. Cover-management (C-factor) estimation using ESA WorldCover.
5. Support practice (P-factor) assignment.
6. Historical rainfall erosivity (R-factor) estimation using CHIRPS.
7. Historical soil erosion estimation using RUSLE.
8. Future rainfall projections using CMIP6.
9. Multi-model ensemble analysis.
10. SSP scenario comparison.
11. Sub-basin zonal statistics.
12. Soil erosion hotspot assessment.
13. Spatial visualization and data exports.

## Climate Scenarios

- SSP1-2.6
- SSP2-4.5
- SSP3-7.0
- SSP5-8.5

## Temporal Coverage

- Historical baseline: 1995–2014
- Mid-century: 2041–2060
- End-century: 2081–2100

## Data Sources

- SRTM DEM
- MERIT Hydro
- SoilGrids
- ESA WorldCover
- CHIRPS Daily Precipitation
- NASA NEX-GDDP-CMIP6

## Software and Platform

- Google Earth Engine
- JavaScript

## Repository Structure

```text
koshi-river-basin-soil-erosion-cmip6/
│
├── README.md
├── koshi_soil_erosion_cmip6.js
└── LICENSE
```

## Outputs

The workflow generates:

- Historical soil erosion raster
- Future soil erosion ensemble maps
- Climate model agreement maps
- Sub-basin erosion statistics
- Percentage change statistics
- Soil erosion hotspot statistics
- GeoTIFF and CSV exports

## Important Note

The script references Google Earth Engine assets. Users must have access to the corresponding boundary assets or replace the asset paths with their own uploaded datasets.

## Author

Charan Bhattarai

## Platform

Google Earth Engine
