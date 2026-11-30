/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ duration: NonNullable<unknown> }} Tablet_Napper_Duration_OverdueInputs */



/**
* | output |
* | --- |
* | "{duration} overdue" |
*
* @param {Tablet_Napper_Duration_OverdueInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_duration_overdue = /** @type {((inputs: Tablet_Napper_Duration_OverdueInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Duration_OverdueInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`${i?.duration} po czasie`)
	return /** @type {LocalizedString} */ (`${i?.duration} overdue`)
});