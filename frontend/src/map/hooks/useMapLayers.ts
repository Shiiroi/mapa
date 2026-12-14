// React Query loader for regions, provinces, municity metadata, and geometries.

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchCountry, fetchProvinces, fetchMunicitiesMeta, fetchMunicitiesGeometryForProvinces, fetchRegions } from "../services/mapApi";
import type { CountryGeoJSON, ProvinceGeoJSON, MunicityGeoJSON, MunicityMeta, Region } from "../types";

interface UseMapLayersOptions {
    loadMunicitiesGeometry?: boolean;
    loadCountryGeometry?: boolean;
    // When true (e.g. homepage initial country view), defer heavy secondary layers until country resolves
    deferSecondaryLayers?: boolean;
    selectedRegionPsgc?: string | null;
    selectedProvincePsgc?: string | null;
}

interface UseMapLayersReturn {
    provinces: ProvinceGeoJSON[];
    municities: MunicityGeoJSON[];
    municityMeta: MunicityMeta[];
    regions: Region[];
    country: CountryGeoJSON | null;
    loading: boolean;
    municitiesLoading: boolean;
    error: Error | null;
}

// Loads and caches map layers; municity geometry is fetched per active province or region on demand.
export function useMapLayers(options: UseMapLayersOptions = {}): UseMapLayersReturn {
    const {
        loadMunicitiesGeometry = false,
        loadCountryGeometry = true,
        deferSecondaryLayers = false,
        selectedRegionPsgc = null,
        selectedProvincePsgc = null,
    } = options;

    const countryQuery = useQuery<CountryGeoJSON>({
        queryKey: ["country"],
        queryFn: fetchCountry,
        staleTime: Infinity,
        enabled: loadCountryGeometry,
    });

    const secondaryEnabled = !deferSecondaryLayers || !loadCountryGeometry || !countryQuery.isLoading;

    const provincesQuery = useQuery<ProvinceGeoJSON[]>({
        queryKey: ["provinces"],
        queryFn: fetchProvinces,
        staleTime: Infinity,
        enabled: secondaryEnabled,
    });

    const municityMetaQuery = useQuery<MunicityMeta[]>({
        queryKey: ["municities", "meta"],
        queryFn: fetchMunicitiesMeta,
        staleTime: Infinity,
        enabled: secondaryEnabled,
    });

    const provincePsgcsToLoad = useMemo(() => {
        if (!loadMunicitiesGeometry) return [];
        if (selectedProvincePsgc) {
            return [selectedProvincePsgc];
        }
        if (selectedRegionPsgc && provincesQuery.data) {
            return provincesQuery.data
                .filter((p) => p.region_psgc === selectedRegionPsgc)
                .map((p) => p.psgc);
        }
        return [];
    }, [loadMunicitiesGeometry, selectedProvincePsgc, selectedRegionPsgc, provincesQuery.data]);

    const municitiesGeometryQuery = useQuery<MunicityGeoJSON[]>({
        queryKey: ["municities", "geometry", provincePsgcsToLoad],
        queryFn: () => fetchMunicitiesGeometryForProvinces(provincePsgcsToLoad),
        staleTime: Infinity,
        gcTime: 24 * 60 * 60 * 1000,
        retry: false,
        enabled: loadMunicitiesGeometry && provincePsgcsToLoad.length > 0,
    });

    const regionsQuery = useQuery<Region[]>({
        queryKey: ["regions"],
        queryFn: fetchRegions,
        staleTime: Infinity,
        enabled: secondaryEnabled,
    });

    const loading = deferSecondaryLayers && loadCountryGeometry
        ? countryQuery.isLoading
        : provincesQuery.isLoading ||
          municityMetaQuery.isLoading ||
          regionsQuery.isLoading ||
          (loadCountryGeometry && countryQuery.isLoading);
    const municitiesLoading = loadMunicitiesGeometry && municitiesGeometryQuery.isLoading;
    const error =
        provincesQuery.error ??
        municityMetaQuery.error ??
        regionsQuery.error ??
        countryQuery.error ??
        municitiesGeometryQuery.error;

    return {
        provinces: provincesQuery.data ?? [],
        municities: municitiesGeometryQuery.data ?? [],
        municityMeta: municityMetaQuery.data ?? [],
        regions: regionsQuery.data ?? [],
        country: countryQuery.data ?? null,
        loading,
        municitiesLoading,
        error: error as Error | null,
    };
}
