/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_No_Entries_DayInputs */



/**
* | output |
* | --- |
* | "No sleep entries for this day." |
*
* @param {Tablet_Napper_No_Entries_DayInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_no_entries_day = /** @type {((inputs?: Tablet_Napper_No_Entries_DayInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_No_Entries_DayInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Brak zapisanych wpisów snu tego dnia.")
	return /** @type {LocalizedString} */ ("No sleep entries for this day.")
});