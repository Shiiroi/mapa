// Fold 2020 CPH age/sex bands into broad young, working-age, and senior totals.

import type { AgeSexBand } from "../types";

export function bandLowerAge(age: string): number {
    const m = age.match(/\d+/);
    return m ? Number(m[0]) : 0;
}

export interface BroadAgeGroups {
    young: number;
    working: number;
    senior: number;
    total: number;
}

export function broadAgeGroups(bands: AgeSexBand[]): BroadAgeGroups {
    let young = 0;
    let working = 0;
    let senior = 0;
    for (const b of bands) {
        const lower = bandLowerAge(b.age);
        if (lower < 15) young += b.both;
        else if (lower < 65) working += b.both;
        else senior += b.both;
    }
    return { young, working, senior, total: young + working + senior };
}
