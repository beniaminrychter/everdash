/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Error_Update_RequiredInputs */



/**
* | output |
* | --- |
* | "Editing entries needs ha-napper 0.3.0 or newer." |
*
* @param {Tablet_Napper_Error_Update_RequiredInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_error_update_required = /** @type {((inputs?: Tablet_Napper_Error_Update_RequiredInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Error_Update_RequiredInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Edycja wpisów wymaga ha-napper 0.3.0 lub nowszego.")
	return /** @type {LocalizedString} */ ("Editing entries needs ha-napper 0.3.0 or newer.")
});