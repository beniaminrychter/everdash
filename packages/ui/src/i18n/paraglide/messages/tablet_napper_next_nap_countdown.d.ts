/**
* | output |
* | --- |
* | "Next nap {countdown}" |
*
*/
export const tablet_napper_next_nap_countdown: ((inputs: Tablet_Napper_Next_Nap_CountdownInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Tablet_Napper_Next_Nap_CountdownInputs, { locale?: "en" | "pl" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Tablet_Napper_Next_Nap_CountdownInputs = { countdown: NonNullable<unknown> };
