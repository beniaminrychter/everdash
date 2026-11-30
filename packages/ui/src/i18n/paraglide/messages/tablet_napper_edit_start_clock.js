/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ time: NonNullable<unknown> }} Tablet_Napper_Edit_Start_ClockInputs */



/**
* | output |
* | --- |
* | "Edit start ({time})" |
*
* @param {Tablet_Napper_Edit_Start_ClockInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_edit_start_clock = /** @type {((inputs: Tablet_Napper_Edit_Start_ClockInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Edit_Start_ClockInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Zmień start (${i?.time})`)
	return /** @type {LocalizedString} */ (`Edit start (${i?.time})`)
});