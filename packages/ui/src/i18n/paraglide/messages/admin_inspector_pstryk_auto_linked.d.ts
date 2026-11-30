/**
* | output |
* | --- |
* | "{count} Pstryk sensors auto-linked from Home Assistant." |
*
*/
export const admin_inspector_pstryk_auto_linked: ((inputs: Admin_Inspector_Pstryk_Auto_LinkedInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Admin_Inspector_Pstryk_Auto_LinkedInputs, { locale?: "en" | "pl" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Admin_Inspector_Pstryk_Auto_LinkedInputs = { count: NonNullable<unknown> };
