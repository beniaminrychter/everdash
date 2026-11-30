/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Delete_Entry_ConfirmInputs */



/**
* | output |
* | --- |
* | "Delete this entry?" |
*
* @param {Tablet_Napper_Delete_Entry_ConfirmInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_delete_entry_confirm = /** @type {((inputs?: Tablet_Napper_Delete_Entry_ConfirmInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Delete_Entry_ConfirmInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Usunąć ten wpis?")
	return /** @type {LocalizedString} */ ("Delete this entry?")
});