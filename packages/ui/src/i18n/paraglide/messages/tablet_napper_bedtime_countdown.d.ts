/**
* | output |
* | --- |
* | "Bedtime {countdown}" |
*
*/
export const tablet_napper_bedtime_countdown: ((inputs: Tablet_Napper_Bedtime_CountdownInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Tablet_Napper_Bedtime_CountdownInputs, { locale?: "en" | "pl" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Tablet_Napper_Bedtime_CountdownInputs = { countdown: NonNullable<unknown> };
