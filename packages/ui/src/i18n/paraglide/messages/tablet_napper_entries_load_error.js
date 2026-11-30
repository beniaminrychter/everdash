/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Entries_Load_ErrorInputs */



/**
* | output |
* | --- |
* | "Could not load today's entries." |
*
* @param {Tablet_Napper_Entries_Load_ErrorInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_entries_load_error = /** @type {((inputs?: Tablet_Napper_Entries_Load_ErrorInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Entries_Load_ErrorInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Nie udało się wczytać dzisiejszych wpisów.")
	return /** @type {LocalizedString} */ ("Could not load today's entries.")
});