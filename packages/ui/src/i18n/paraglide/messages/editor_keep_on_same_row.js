/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Editor_Keep_On_Same_RowInputs */



/**
* | output |
* | --- |
* | "Keep on same row" |
*
* @param {Editor_Keep_On_Same_RowInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const editor_keep_on_same_row = /** @type {((inputs?: Editor_Keep_On_Same_RowInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Editor_Keep_On_Same_RowInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Pozostaw w tym samym wierszu")
	return /** @type {LocalizedString} */ ("Keep on same row")
});