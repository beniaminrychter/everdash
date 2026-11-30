/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Loading_EntriesInputs */



/**
* | output |
* | --- |
* | "Loading entries…" |
*
* @param {Tablet_Napper_Loading_EntriesInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_loading_entries = /** @type {((inputs?: Tablet_Napper_Loading_EntriesInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Loading_EntriesInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Wczytywanie wpisów…")
	return /** @type {LocalizedString} */ ("Loading entries…")
});