/**
* | output |
* | --- |
* | "Ends ~{time}" |
*
*/
export const tablet_napper_ends_time: ((inputs: Tablet_Napper_Ends_TimeInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Tablet_Napper_Ends_TimeInputs, { locale?: "en" | "pl" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Tablet_Napper_Ends_TimeInputs = { time: NonNullable<unknown> };
