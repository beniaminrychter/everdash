/**
* | output |
* | --- |
* | "Since {time}" |
*
*/
export const tablet_napper_since_time: ((inputs: Tablet_Napper_Since_TimeInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Tablet_Napper_Since_TimeInputs, { locale?: "en" | "pl" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Tablet_Napper_Since_TimeInputs = { time: NonNullable<unknown> };
