/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Delete_Active_NapInputs */



/**
* | output |
* | --- |
* | "Delete active nap" |
*
* @param {Tablet_Napper_Delete_Active_NapInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_delete_active_nap = /** @type {((inputs?: Tablet_Napper_Delete_Active_NapInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Delete_Active_NapInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Usuń bieżącą drzemkę")
	return /** @type {LocalizedString} */ ("Delete active nap")
});