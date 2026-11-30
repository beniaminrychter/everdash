/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Pstryk_Custom_SelectionInputs */



/**
* | output |
* | --- |
* | "Custom sensor selection" |
*
* @param {Admin_Inspector_Pstryk_Custom_SelectionInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_custom_selection = /** @type {((inputs?: Admin_Inspector_Pstryk_Custom_SelectionInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_Custom_SelectionInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Własny wybór sensorów")
	return /** @type {LocalizedString} */ ("Custom sensor selection")
});