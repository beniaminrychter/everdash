/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Delete_Bedtime_EntryInputs */



/**
* | output |
* | --- |
* | "Delete bedtime entry" |
*
* @param {Tablet_Napper_Delete_Bedtime_EntryInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_delete_bedtime_entry = /** @type {((inputs?: Tablet_Napper_Delete_Bedtime_EntryInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Delete_Bedtime_EntryInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Usuń wpis snu nocnego")
	return /** @type {LocalizedString} */ ("Delete bedtime entry")
});