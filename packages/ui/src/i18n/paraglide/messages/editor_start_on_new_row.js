/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Editor_Start_On_New_RowInputs */



/**
* | output |
* | --- |
* | "Start on new row" |
*
* @param {Editor_Start_On_New_RowInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const editor_start_on_new_row = /** @type {((inputs?: Editor_Start_On_New_RowInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Editor_Start_On_New_RowInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Zacznij w nowym wierszu")
	return /** @type {LocalizedString} */ ("Start on new row")
});