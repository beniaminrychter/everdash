/**
* | output |
* | --- |
* | "Open {name} forecast" |
*
*/
export const tablet_open_name_forecast: ((inputs: Tablet_Open_Name_ForecastInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Tablet_Open_Name_ForecastInputs, { locale?: "en" | "pl" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Tablet_Open_Name_ForecastInputs = { name: NonNullable<unknown> };
