// React Query hooks for built-in custom overlay datasets and their PSGC values.

import { useQuery } from "@tanstack/react-query";
import { fetchCustomDatasetValues, fetchCustomDatasets } from "../services/mapApi";

export function useCustomDatasets() {
    return useQuery({
        queryKey: ["custom-datasets"],
        queryFn: fetchCustomDatasets,
        staleTime: Infinity,
        gcTime: 24 * 60 * 60 * 1000,
    });
}

export function useCustomDatasetValues(datasetId: string | null) {
    return useQuery({
        queryKey: ["custom-dataset-values", datasetId],
        queryFn: () => fetchCustomDatasetValues(datasetId!),
        enabled: !!datasetId,
        staleTime: Infinity,
        gcTime: 24 * 60 * 60 * 1000,
    });
}
