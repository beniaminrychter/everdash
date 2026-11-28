/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_New_Row_HintInputs */



/**
* | output |
* | --- |
* | "Place this card at the start of the next row instead of beside the previous card." |
*
* @param {Admin_Inspector_New_Row_HintInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_new_row_hint = /** @type {((inputs?: Admin_Inspector_New_Row_HintInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_New_Row_HintInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Umieść tę kartę na początku kolejnego wiersza zamiast obok poprzedniej.")
	return /** @type {LocalizedString} */ ("Place this card at the start of the next row instead of beside the previous card.")
});