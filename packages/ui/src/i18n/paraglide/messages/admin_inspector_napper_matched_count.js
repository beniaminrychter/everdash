/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ count: NonNullable<unknown> }} Admin_Inspector_Napper_Matched_CountInputs */



/**
* | output |
* | --- |
* | "{count} of 8 entities found" |
*
* @param {Admin_Inspector_Napper_Matched_CountInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_matched_count = /** @type {((inputs: Admin_Inspector_Napper_Matched_CountInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_Matched_CountInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Znaleziono ${i?.count} z 8 encji`)
	return /** @type {LocalizedString} */ (`${i?.count} of 8 entities found`)
});