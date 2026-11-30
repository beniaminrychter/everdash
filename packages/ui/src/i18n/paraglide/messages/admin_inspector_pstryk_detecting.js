/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Pstryk_DetectingInputs */



/**
* | output |
* | --- |
* | "Detecting Pstryk sensors…" |
*
* @param {Admin_Inspector_Pstryk_DetectingInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_detecting = /** @type {((inputs?: Admin_Inspector_Pstryk_DetectingInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_DetectingInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Wykrywanie sensorów Pstryk…")
	return /** @type {LocalizedString} */ ("Detecting Pstryk sensors…")
});