/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_No_Entries_TodayInputs */



/**
* | output |
* | --- |
* | "No sleep entries logged today." |
*
* @param {Tablet_Napper_No_Entries_TodayInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_no_entries_today = /** @type {((inputs?: Tablet_Napper_No_Entries_TodayInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_No_Entries_TodayInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Brak zapisanych wpisów snu dzisiaj.")
	return /** @type {LocalizedString} */ ("No sleep entries logged today.")
});