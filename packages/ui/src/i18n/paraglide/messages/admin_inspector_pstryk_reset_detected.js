/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Pstryk_Reset_DetectedInputs */



/**
* | output |
* | --- |
* | "Reset to detected sensors" |
*
* @param {Admin_Inspector_Pstryk_Reset_DetectedInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_reset_detected = /** @type {((inputs?: Admin_Inspector_Pstryk_Reset_DetectedInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_Reset_DetectedInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Przywróć wykryte sensory")
	return /** @type {LocalizedString} */ ("Reset to detected sensors")
});