/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ name: NonNullable<unknown> }} Tablet_Open_Name_ForecastInputs */



/**
* | output |
* | --- |
* | "Open {name} forecast" |
*
* @param {Tablet_Open_Name_ForecastInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_open_name_forecast = /** @type {((inputs: Tablet_Open_Name_ForecastInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Open_Name_ForecastInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Otwórz prognozę: ${i?.name}`)
	return /** @type {LocalizedString} */ (`Open ${i?.name} forecast`)
});