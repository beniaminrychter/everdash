/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ count: NonNullable<unknown> }} Admin_Inspector_Pstryk_Matched_CountInputs */



/**
* | output |
* | --- |
* | "{count} sensors matched" |
*
* @param {Admin_Inspector_Pstryk_Matched_CountInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_matched_count = /** @type {((inputs: Admin_Inspector_Pstryk_Matched_CountInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_Matched_CountInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Dopasowano ${i?.count} sensorów`)
	return /** @type {LocalizedString} */ (`${i?.count} sensors matched`)
});