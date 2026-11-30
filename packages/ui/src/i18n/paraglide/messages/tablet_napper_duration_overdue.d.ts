/**
* | output |
* | --- |
* | "{duration} overdue" |
*
*/
export const tablet_napper_duration_overdue: ((inputs: Tablet_Napper_Duration_OverdueInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Tablet_Napper_Duration_OverdueInputs, { locale?: "en" | "pl" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Tablet_Napper_Duration_OverdueInputs = { duration: NonNullable<unknown> };
