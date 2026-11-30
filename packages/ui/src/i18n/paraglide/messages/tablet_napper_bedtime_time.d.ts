/**
* | output |
* | --- |
* | "Bedtime {time}" |
*
*/
export const tablet_napper_bedtime_time: ((inputs: Tablet_Napper_Bedtime_TimeInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Tablet_Napper_Bedtime_TimeInputs, { locale?: "en" | "pl" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Tablet_Napper_Bedtime_TimeInputs = { time: NonNullable<unknown> };
