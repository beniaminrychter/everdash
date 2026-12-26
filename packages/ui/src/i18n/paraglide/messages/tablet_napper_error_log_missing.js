/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Error_Log_MissingInputs */



/**
* | output |
* | --- |
* | "This entry no longer exists." |
*
* @param {Tablet_Napper_Error_Log_MissingInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_error_log_missing = /** @type {((inputs?: Tablet_Napper_Error_Log_MissingInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Error_Log_MissingInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Ten wpis już nie istnieje.")
	return /** @type {LocalizedString} */ ("This entry no longer exists.")
});